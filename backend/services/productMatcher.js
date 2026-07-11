const fs = require('fs');
const path = require('path');

let _products = null;

function loadProducts() {
  if (_products) return _products;
  const csvPath = path.join(__dirname, '../../LISTA PRODUCTOS PROTOKIMICA - Hoja 1.csv');
  if (!fs.existsSync(csvPath)) {
    console.warn('[Products] CSV no encontrado:', csvPath);
    _products = [];
    return _products;
  }
  const content = fs.readFileSync(csvPath, 'utf-8');
  const lines = content.split('\n').slice(1); // skip header
  _products = lines
    .map((line) => {
      const parts = line.split(',');
      return {
        codigo: parts[0]?.trim(),
        descripcion: parts[1]?.trim(),
        referencia: parts[2]?.trim() || '',
      };
    })
    .filter((p) => p.codigo && p.descripcion);
  // Pre-calcular tokens canónicos por producto
  _products.forEach((p) => {
    p._tokens = canonicalTokens(`${p.descripcion} ${p.referencia}`);
  });
  console.log(`[Products] Cargados ${_products.length} productos`);
  return _products;
}

// ── Diccionario bilingüe (inglés ↔ español) + abreviaturas ──────────
// Cada variante se mapea a una raíz canónica común.
const CANON = {
  // formas físicas
  granular: 'gran', gran: 'gran',
  powder: 'polvo', polvo: 'polvo',
  liquid: 'liquido', liquido: 'liquido', liquida: 'liquido',
  flake: 'escama', flakes: 'escama', escama: 'escama', escamas: 'escama',
  // hidratos
  pentahydrate: 'pentahidr', pentahidratado: 'pentahidr', pentahidratada: 'pentahidr', pentahidr: 'pentahidr', pentahidrato: 'pentahidr',
  decahydrate: 'decahidr', decahidratado: 'decahidr', decahidratada: 'decahidr', decahidr: 'decahidr',
  monohydrate: 'monohidr', monohidratado: 'monohidr', monohidr: 'monohidr',
  anhydrous: 'anhidro', anhidro: 'anhidro', anhidra: 'anhidro',
  // pureza / calidad
  pure: 'puro', puro: 'puro', pura: 'puro',
  food: 'alimenticio', alimenticio: 'alimenticio', grade: 'grado', grado: 'grado',
  technical: 'tecnico', tecnico: 'tecnico',
  // sustancias comunes
  acid: 'acido', acido: 'acido',
  oil: 'aceite', aceite: 'aceite',
  mineral: 'mineral',
  boric: 'borico', borico: 'borico',
  borax: 'borax', etibor: 'borax', // ETIBOR es marca comercial de bórax (Eti Maden)
  sulfate: 'sulfato', sulphate: 'sulfato', sulfato: 'sulfato',
  copper: 'cobre', cobre: 'cobre',
  phosphoric: 'fosforico', fosforico: 'fosforico', phosphate: 'fosfato', fosfato: 'fosfato',
  acetic: 'acetico', acetico: 'acetico', glacial: 'glacial',
  sodium: 'sodio', sodio: 'sodio', potassium: 'potasio', potasio: 'potasio',
  hydroxide: 'hidroxido', hidroxido: 'hidroxido',
  chinese: 'chino', chino: 'chino', china: 'chino',
  fg: 'alimenticio', // Food Grade abreviado
  glycerin: 'glicerina', glycerine: 'glicerina', glycerol: 'glicerina', glicerina: 'glicerina', glicerol: 'glicerina',
  paraffin: 'parafina', parafina: 'parafina',
  // origen
  turkish: 'turko', turkey: 'turko', turco: 'turko', turko: 'turko', turka: 'turko',
};

// palabras/unidades irrelevantes para el match
const STOPWORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'y', 'o', 'con', 'para', 'min', 'max',
  'kg', 'kgs', 'g', 'gr', 'gramos', 'mg', 'ml', 'lt', 'l', 'saco', 'bolsa', 'caneca',
  'x', 'por', 'and', 'of', 'the', 'in',
]);

function normalize(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quitar acentos
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Convierte texto -> set de tokens canónicos (sin stopwords, sin unidades/medidas)
function canonicalTokens(str) {
  const raw = normalize(str).split(' ');
  const tokens = new Set();
  for (let t of raw) {
    if (!t) continue;
    if (STOPWORDS.has(t)) continue;
    // descartar medidas tipo 500ml, 25kg, x1, 96
    if (/^\d+[a-z]*$/.test(t) || /^\d+$/.test(t)) continue;
    t = CANON[t] || t;
    tokens.add(t);
  }
  return tokens;
}

// ¿dos tokens coinciden? exacto = 1, prefijo (>=4 chars) = 0.85
function tokenMatch(a, b) {
  if (a === b) return 1;
  const min = Math.min(a.length, b.length);
  if (min >= 4 && (a.startsWith(b) || b.startsWith(a))) return 0.85;
  return 0;
}

// Score F1 entre dos sets de tokens canónicos
function scoreTokens(qTokens, cTokens) {
  if (!qTokens.size || !cTokens.size) return 0;
  let matchedQ = 0;
  for (const q of qTokens) {
    let best = 0;
    for (const c of cTokens) best = Math.max(best, tokenMatch(q, c));
    matchedQ += best;
  }
  let matchedC = 0;
  for (const c of cTokens) {
    let best = 0;
    for (const q of qTokens) best = Math.max(best, tokenMatch(c, q));
    matchedC += best;
  }
  const recall = matchedQ / qTokens.size;
  const precision = matchedC / cTokens.size;
  if (recall + precision === 0) return 0;
  return (2 * recall * precision) / (recall + precision); // F1
}

// Devuelve las mejores N coincidencias como opciones
function findMatches(productName, limit = 4, minScore = 0.25) {
  if (!productName) return [];
  const products = loadProducts();
  const qTokens = canonicalTokens(productName);

  const scored = products
    .map((p) => ({ codigo: p.codigo, descripcion: p.descripcion, referencia: p.referencia, score: scoreTokens(qTokens, p._tokens) }))
    .filter((p) => p.score >= minScore)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit);
}

function findBestMatch(productName) {
  const matches = findMatches(productName, 1);
  return matches.length ? matches[0] : null;
}

function searchProducts(query) {
  const products = loadProducts();
  if (!query) return products.slice(0, 20);
  // Búsqueda por substring directa O por tokens canónicos (fuzzy)
  const q = normalize(query);
  const direct = products.filter(
    (p) => normalize(p.descripcion).includes(q) || normalize(p.codigo).includes(q)
  );
  if (direct.length >= 3) return direct.slice(0, 20);
  // completar con coincidencias fuzzy
  const fuzzy = findMatches(query, 20, 0.2);
  const seen = new Set(direct.map((p) => p.codigo));
  const merged = [...direct];
  for (const f of fuzzy) {
    if (!seen.has(f.codigo)) {
      merged.push(f);
      seen.add(f.codigo);
    }
  }
  return merged.slice(0, 20);
}

function getAllProducts() {
  return loadProducts();
}

module.exports = { findBestMatch, findMatches, searchProducts, getAllProducts };
