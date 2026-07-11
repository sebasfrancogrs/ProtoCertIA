require('dotenv').config();
const express = require('express');
const cors = require('cors');

const extractRouter = require('./routes/extract');
const generateRouter = require('./routes/generate');
const certsRouter = require('./routes/certs');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '50mb' }));

app.use('/api/extract', extractRouter);
app.use('/api/generate', generateRouter);
app.use('/api/certs', certsRouter);

app.get('/api/health', (req, res) => {
  const { getActiveProvider } = require('./services/aiExtractor');
  let provider = null;
  let providerError = null;
  try {
    provider = getActiveProvider();
  } catch (e) {
    providerError = e.message;
  }
  res.json({
    status: 'ok',
    provider: provider ? { name: provider.name, model: provider.model } : null,
    providerError,
    supabase: !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
  });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Protokimica QA API corriendo en http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});
