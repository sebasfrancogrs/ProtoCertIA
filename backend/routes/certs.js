const express = require('express');
const { getCertificates, getCertificateById } = require('../services/supabase');
const { searchProducts, getAllProducts } = require('../services/productMatcher');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { search, limit } = req.query;
    const certs = await getCertificates({ search, limit: limit ? parseInt(limit) : 50 });
    res.json({ success: true, data: certs });
  } catch (err) {
    console.error('[Certs] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const cert = await getCertificateById(req.params.id);
    res.json({ success: true, data: cert });
  } catch (err) {
    res.status(404).json({ error: 'Certificado no encontrado' });
  }
});

router.get('/products/search', (req, res) => {
  const { q } = req.query;
  const results = searchProducts(q);
  res.json({ success: true, data: results });
});

router.get('/products/all', (req, res) => {
  const products = getAllProducts();
  res.json({ success: true, data: products });
});

module.exports = router;
