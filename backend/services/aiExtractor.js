const OpenAI = require('openai');
const axios = require('axios');
require('dotenv').config();

const EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    producto: { type: 'string', description: 'Nombre del producto químico' },
    proveedor: { type: 'string', description: 'Nombre del fabricante o proveedor' },
    lote_fabricante: { type: 'string', description: 'Número de lote del fabricante' },
    lote_protokimica: { type: 'string', description: 'Número de lote de Protokimica si aparece escrito a mano en el documento' },
    fecha_fabricacion: { type: 'string', description: 'Fecha de fabricación en formato DD/MM/YYYY' },
    fecha_vencimiento: { type: 'string', description: 'Fecha de vencimiento en formato DD/MM/YYYY' },
    parametros: {
      type: 'array',
      description: 'Lista de parámetros de análisis del certificado',
      items: {
        type: 'object',
        properties: {
          nombre: { type: 'string', description: 'Nombre del parámetro o prueba' },
          unidad: { type: 'string', description: 'Unidad de medida, usar - si no aplica' },
          requisito: { type: 'string', description: 'Especificación o requisito (límite, rango, etc.)' },
          metodo: { type: 'string', description: 'Método de análisis (USP, BP, VISUAL, etc.)' },
          resultado: { type: 'string', description: 'Resultado obtenido' },
        },
        required: ['nombre', 'unidad', 'requisito', 'metodo', 'resultado'],
      },
    },
  },
  required: ['producto', 'proveedor', 'lote_fabricante', 'fecha_fabricacion', 'fecha_vencimiento', 'parametros'],
};

const SYSTEM_PROMPT = `Eres un experto en análisis de certificados de calidad de productos químicos. Extraes información estructurada de certificados de análisis (Certificate of Analysis) de proveedores en cualquier idioma y formato. Respondes ÚNICAMENTE con JSON válido, sin texto adicional ni markdown.`;

const USER_PROMPT = `Extrae TODOS los datos de este certificado de análisis químico y devuelve un objeto JSON con EXACTAMENTE esta estructura:

{
  "producto": "nombre del producto químico",
  "proveedor": "nombre del fabricante/empresa que emite el certificado",
  "lote_fabricante": "número de lote/batch del fabricante",
  "lote_protokimica": "lote escrito a mano (formato: números + RMC + año), si existe; si no, vacío",
  "fecha_fabricacion": "fecha de fabricación en formato DD/MM/YYYY",
  "fecha_vencimiento": "fecha de vencimiento en formato DD/MM/YYYY",
  "parametros": [
    { "nombre": "...", "unidad": "...", "requisito": "...", "metodo": "...", "resultado": "..." }
  ]
}

REGLAS IMPORTANTES:
- En "parametros" incluye UNA entrada por CADA FILA de la tabla de especificaciones/análisis. No omitas ninguna fila.
- "nombre" debe ser el VALOR de la celda de esa fila (el nombre del componente/prueba específico), NUNCA el título de la columna. Ejemplo: si la columna se titula "Bileşen (Component)" o "Parámetro", el nombre de cada fila es su contenido real: "B2O3", "Na2O", "SO4", "Cl", "Fe", "Sieve (-)0.075 mm", etc. JAMÁS repitas el encabezado de la columna como nombre.
- Transcribe los nombres tal como aparecen, incluyendo fórmulas químicas y subíndices (B2O3, Na2B4O7.5H2O, Na2O).
- "requisito" es la especificación/límite (ej: "85.00", "max 20", "61.59-61.82").
- "resultado" es el valor obtenido en el análisis.
- "metodo" es el método de prueba (USP, BP, VISUAL, etc.); usa "" si no aparece.
- "unidad" es la unidad de medida; usa "-" si no aplica.
- FECHAS: "fecha_fabricacion" corresponde a la fecha de producción (etiquetas: "Production Date", "Üretim Tarihi", "Mfg Date", "Fecha de Fabricación"). "fecha_vencimiento" corresponde a la fecha de caducidad (etiquetas: "Expire Date", "Son Kullanma Tarihi", "Exp Date", "Best Before", "Fecha de Vencimiento"). Lee los dígitos con MÁXIMA precisión (ej: 22.09.2025 = 22/09/2025, NO 28/09/2025). Conviértelas al formato DD/MM/YYYY.
- "lote_protokimica": busca una anotación MANUSCRITA (escrita a mano, distinta del texto impreso), normalmente cerca de un sello o al margen. Ese bloque manuscrito suele tener VARIAS líneas, por ejemplo: "MP 10039X094", "LOTE: 8mc2026011", "F.P: ...", "F.U: ...". Debes extraer ÚNICAMENTE el valor que aparece después de la etiqueta "LOTE:" (en el ejemplo sería "8mc2026011"). NO incluyas el prefijo "LOTE:", NO uses el código que empieza con "MP" ni "10039X094" (eso es el código de producto, no el lote). Si no hay ninguna anotación a mano con "LOTE:", deja "".
- "lote_fabricante": es el lote/batch IMPRESO del fabricante (Lot No, Batch No), distinto del manuscrito.
- Responde SOLO el JSON, sin explicaciones.`;

function getActiveProvider() {
  const providers = [
    {
      name: 'openrouter',
      enabled: process.env.OPENROUTER_ENABLED === 'true',
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-exp:free',
      baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
    },
    {
      name: 'claude',
      enabled: process.env.CLAUDE_ENABLED === 'true',
      apiKey: process.env.CLAUDE_API_KEY,
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-6',
      baseURL: 'https://api.anthropic.com/v1',
    },
    {
      name: 'openai',
      enabled: process.env.OPENAI_ENABLED === 'true',
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      baseURL: 'https://api.openai.com/v1',
    },
    {
      name: 'ollama',
      enabled: process.env.OLLAMA_ENABLED === 'true',
      apiKey: 'ollama',
      model: process.env.OLLAMA_MODEL || 'llava',
      baseURL: (process.env.OLLAMA_BASE_URL || 'http://localhost:11434') + '/v1',
    },
  ];

  const active = providers.find((p) => p.enabled);
  if (!active) {
    throw new Error(
      'No hay modelo de IA activo. Configura *_ENABLED=true en el .env para al menos un proveedor.'
    );
  }
  return active;
}

// images: array de base64 PNG (una por página). mimeType por defecto image/png
async function extractCertificateData(images, mimeType = 'image/png') {
  const provider = getActiveProvider();
  console.log(`[AI] Usando proveedor: ${provider.name} / modelo: ${provider.model}`);

  const imageList = Array.isArray(images) ? images : [images];

  const client = new OpenAI({
    apiKey: provider.apiKey,
    baseURL: provider.baseURL,
    defaultHeaders:
      provider.name === 'openrouter'
        ? {
            'HTTP-Referer': 'https://protokimica.com',
            'X-Title': 'Protokimica QA Certs',
          }
        : {},
  });

  const imageContent = imageList.map((b64) => ({
    type: 'image_url',
    image_url: { url: `data:${mimeType};base64,${b64}` },
  }));

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: [...imageContent, { type: 'text', text: USER_PROMPT }] },
  ];

  // Reintentos: los modelos gratuitos a veces cortan la respuesta (error 502 / truncado)
  const MAX_ATTEMPTS = 3;
  let lastErr = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model: provider.model,
        messages,
        max_tokens: 4096,
      });

      const choice = response.choices?.[0];
      const content = choice?.message?.content;
      const finish = choice?.finish_reason;

      if (!content) {
        throw new Error(choice?.error?.message || 'La IA no devolvió contenido');
      }

      const parsed = parseJSON(content);
      if (!parsed) {
        // Truncado o inválido → señal para reintentar
        throw new Error(`JSON inválido/truncado (finish_reason: ${finish})`);
      }

      if (attempt > 1) console.log(`[AI] Éxito en intento ${attempt}`);
      return validateAndNormalize(parsed);
    } catch (err) {
      lastErr = err;
      console.warn(`[AI] Intento ${attempt}/${MAX_ATTEMPTS} falló: ${err.message}`);
      if (attempt < MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 1500 * attempt)); // backoff
      }
    }
  }

  throw new Error(`La IA falló tras ${MAX_ATTEMPTS} intentos: ${lastErr?.message || 'desconocido'}`);
}

// Parseo robusto: maneja ```json ... ```, texto antes/después del JSON, etc.
function parseJSON(content) {
  // Intento directo
  try {
    return JSON.parse(content);
  } catch {}

  // Quitar fences markdown
  let cleaned = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {}

  // Extraer el primer bloque { ... } balanceado
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(cleaned.substring(start, end + 1));
    } catch {}
  }

  // Último recurso: reparar JSON truncado (cierra strings/arrays/objetos abiertos)
  const repaired = repairTruncatedJSON(cleaned.substring(start === -1 ? 0 : start));
  if (repaired) {
    try {
      return JSON.parse(repaired);
    } catch {}
  }
  return null;
}

// Cierra un JSON cortado a mitad: elimina la última propiedad incompleta y balancea llaves/corchetes.
function repairTruncatedJSON(s) {
  if (!s || s[0] !== '{') return null;
  // Cortar en la última coma o cierre completo para descartar lo incompleto
  let cut = Math.max(s.lastIndexOf('},'), s.lastIndexOf('",'), s.lastIndexOf('],'));
  let body = cut > 0 ? s.substring(0, cut + 1) : s;

  // Contar llaves/corchetes abiertos (ignorando los que están dentro de strings)
  let inStr = false, esc = false, open = [];
  for (const ch of body) {
    if (esc) { esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch === '"') inStr = !inStr;
    if (inStr) continue;
    if (ch === '{' || ch === '[') open.push(ch);
    else if (ch === '}' || ch === ']') open.pop();
  }
  if (inStr) body += '"';
  // Quitar coma colgante
  body = body.replace(/,\s*$/, '');
  // Cerrar lo que quedó abierto
  while (open.length) {
    body += open.pop() === '{' ? '}' : ']';
  }
  return body;
}

function validateAndNormalize(data) {
  const errors = [];

  if (!data.producto) errors.push('producto');
  if (!data.proveedor) errors.push('proveedor');
  if (!data.lote_fabricante) errors.push('lote_fabricante');
  if (!data.fecha_fabricacion) errors.push('fecha_fabricacion');
  if (!data.fecha_vencimiento) errors.push('fecha_vencimiento');
  if (!Array.isArray(data.parametros) || data.parametros.length === 0) {
    errors.push('parametros (array vacío)');
  }

  if (errors.length > 0) {
    console.warn('[AI] Campos faltantes:', errors.join(', '));
  }

  return {
    producto: data.producto || '',
    proveedor: data.proveedor || '',
    lote_fabricante: data.lote_fabricante || '',
    lote_protokimica: data.lote_protokimica || '',
    fecha_fabricacion: data.fecha_fabricacion || '',
    fecha_vencimiento: data.fecha_vencimiento || '',
    parametros: (data.parametros || []).map((p) => ({
      nombre: p.nombre || '',
      unidad: p.unidad || '-',
      requisito: p.requisito || '',
      metodo: p.metodo || '',
      resultado: p.resultado || '',
    })),
    _warnings: errors.length > 0 ? `Campos incompletos: ${errors.join(', ')}` : null,
  };
}

module.exports = { extractCertificateData, getActiveProvider, parseJSON, repairTruncatedJSON };
