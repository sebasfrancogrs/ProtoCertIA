const express = require('express');
const multer = require('multer');
const { extractCertificateData, getActiveProvider } = require('../services/aiExtractor');
const { findMatches } = require('../services/productMatcher');
const { pdfToImages } = require('../services/pdfToImage');
const { getCached, setCached, isEnabled } = require('../services/extractCache');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

router.post('/', upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Se requiere un archivo PDF' });

    const { mimetype, buffer } = req.file;
    const provider = getActiveProvider();

    // force=true → ignorar caché y re-escanear con IA
    const forceRescan = req.body?.force === 'true' || req.query?.force === 'true';

    // 1) Intentar caché (ahorro de tokens en desarrollo)
    let extracted = forceRescan ? null : getCached(buffer);
    let fromCache = !!extracted;
    if (forceRescan) console.log('[Extract] force=true → re-escaneando con IA');

    // 2) Si no hay caché, escanear con IA
    if (!extracted) {
      let images; // array de base64
      let mimeType;

      if (mimetype === 'application/pdf') {
        console.log('[Extract] Convirtiendo PDF a imágenes...');
        images = await pdfToImages(buffer, { maxPages: 2, scale: 2.0 });
        mimeType = 'image/png';
        if (!images.length) throw new Error('No se pudo extraer ninguna página del PDF');
        console.log(`[Extract] ${images.length} página(s) convertida(s)`);
      } else if (mimetype.startsWith('image/')) {
        images = [buffer.toString('base64')];
        mimeType = mimetype;
      } else {
        return res.status(400).json({ error: 'Formato no soportado. Use PDF o imagen.' });
      }

      console.log(`[Extract] Procesando ${req.file.originalname} con ${provider.name}`);
      extracted = await extractCertificateData(images, mimeType);
      setCached(buffer, extracted); // guardar para próximas iteraciones
    }

    // El matching SIEMPRE corre fresco (no consume tokens), incluso sobre datos cacheados.
    // Limpiar matches previos por si vienen de una versión anterior en caché.
    delete extracted._product_match;
    delete extracted._product_options;

    if (extracted.producto) {
      const matches = findMatches(extracted.producto, 4);
      if (matches.length) {
        const best = matches[0];
        extracted.codigo_pk = best.codigo; // siempre asignar el mejor candidato
        extracted._product_match = { codigo: best.codigo, descripcion: best.descripcion, score: best.score };
        extracted._product_options = matches; // opciones para que el usuario elija
      }
    }

    res.json({ success: true, data: extracted, provider: provider.name, cached: fromCache });
  } catch (err) {
    console.error('[Extract] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
