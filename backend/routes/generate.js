const express = require('express');
const { generateCertificatePDF } = require('../services/pdfGenerator');
const { saveCertificate } = require('../services/supabase');

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const certData = req.body;
    if (!certData || !certData.producto) {
      return res.status(400).json({ error: 'Datos del certificado requeridos' });
    }

    const pdfBuffer = await generateCertificatePDF(certData);

    // Save to Supabase (non-blocking, don't fail if DB is down)
    let saved = null;
    try {
      saved = await saveCertificate(certData, pdfBuffer);
    } catch (dbErr) {
      console.warn('[Generate] No se pudo guardar en Supabase:', dbErr.message);
    }

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="cert_${certData.lote_protokimica || Date.now()}.pdf"`,
      'X-Certificate-Id': saved?.id || '',
    });
    res.send(pdfBuffer);
  } catch (err) {
    console.error('[Generate] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Preview endpoint (returns PDF inline)
router.post('/preview', async (req, res) => {
  try {
    const certData = req.body;
    const pdfBuffer = await generateCertificatePDF(certData);
    res.set({ 'Content-Type': 'application/pdf' });
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
