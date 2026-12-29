require('dotenv').config();
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Standard HTTP security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  // Allow deployed Vercel production/preview domains when running on Vercel
  if (process.env.VERCEL && /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
}

app.use(cors({
  origin: (origin, cb) => {
    if (isAllowedOrigin(origin)) return cb(null, true);
    const err = new Error(`Origin ${origin} not allowed by CORS`);
    err.status = 403;
    return cb(err);
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
}));

app.use(express.json({ limit: '100kb' }));

// Lightweight in-memory rate limiter for compute/upstream-heavy POST endpoints (60 req/min/IP)
const rateBuckets = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 60;

function rateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now - v.start > RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  if (bucket.count > RATE_MAX) {
    return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
  }
  return next();
}

app.use('/api/predict-coordinate', rateLimit);
app.use('/api/simulate', rateLimit);

// Friendly root response
app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'HimVigil Express API',
    version: '3.0.0',
    message: 'Backend is running. Query an API endpoint below.',
    endpoints: [
      '/health',
      '/api/villages',
      '/api/live-feed',
      '/api/predict-coordinate',
      '/api/simulate',
      '/api/risk/:villageId',
      '/api/alerts',
      '/api/history',
      '/api/model-status',
      '/api/model-card',
    ],
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'HimVigil Express API',
    version: '3.0.0',
    port: PORT,
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', apiRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.path });
});

app.use((err, _req, res, _next) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) {
    console.error('[Server Error]:', err.message);
  }
  res.status(status).json({
    error: status === 400 ? 'Invalid JSON request body' : status === 403 ? 'Forbidden by CORS policy' : 'Internal Server Error',
  });
});

if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`HimVigil API v3 listening on http://localhost:${PORT} (http://127.0.0.1:${PORT})`);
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
