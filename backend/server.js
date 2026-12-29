require('dotenv').config();
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    return cb(new Error(`Origin ${origin} not allowed by CORS`));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type']
}));

app.use(express.json({ limit: '100kb' }));

// Friendly root response so visiting http://127.0.0.1:5000 directly never shows 404
app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'HimVigil Express API',
    version: '2.0.0',
    message: 'Backend is running. Open the frontend at http://localhost:5173 or query an API endpoint below.',
    endpoints: [
      '/health',
      '/api/villages',
      '/api/live-feed',
      '/api/risk/:villageId',
      '/api/alerts',
      '/api/history',
      '/api/model-status',
      '/api/model-card'
    ],
    timestamp: new Date().toISOString()
  });
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'HimVigil Express API',
    version: '2.0.0',
    port: PORT,
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

app.use('/api', apiRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.path });
});

app.use((err, _req, res, _next) => {
  console.error('[Server Error]:', err.message);
  res.status(500).json({ error: 'Internal Server Error' });
});

if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`HimVigil API v2 listening on http://localhost:${PORT} (http://127.0.0.1:${PORT})`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[ERR] Port ${PORT} is already in use. Stop the existing backend process or set PORT to a free port.`);
      process.exit(1);
    }
    throw err;
  });
}

module.exports = app;
