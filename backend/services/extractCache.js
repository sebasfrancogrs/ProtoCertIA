// Caché en disco para extracciones de IA (modo desarrollo / ahorro de tokens).
// Guarda el JSON extraído indexado por el hash del contenido del PDF.
// Activar/desactivar con EXTRACT_CACHE=true en .env

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CACHE_DIR = path.join(__dirname, '../.cache-extract');
const ENABLED = process.env.EXTRACT_CACHE === 'true';

function ensureDir() {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function hashBuffer(buffer) {
  return crypto.createHash('md5').update(buffer).digest('hex');
}

// Devuelve el JSON cacheado o null
function getCached(buffer) {
  if (!ENABLED) return null;
  try {
    const file = path.join(CACHE_DIR, `${hashBuffer(buffer)}.json`);
    if (fs.existsSync(file)) {
      console.log('[Cache] HIT — usando extracción guardada (0 tokens)');
      return JSON.parse(fs.readFileSync(file, 'utf-8'));
    }
  } catch (e) {
    console.warn('[Cache] error al leer:', e.message);
  }
  return null;
}

// Guarda el JSON extraído
function setCached(buffer, data) {
  if (!ENABLED) return;
  try {
    ensureDir();
    const file = path.join(CACHE_DIR, `${hashBuffer(buffer)}.json`);
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
    console.log('[Cache] guardado:', path.basename(file));
  } catch (e) {
    console.warn('[Cache] error al guardar:', e.message);
  }
}

function isEnabled() {
  return ENABLED;
}

module.exports = { getCached, setCached, isEnabled };
