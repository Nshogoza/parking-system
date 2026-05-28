require('dotenv').config();
const express = require('express');
const cors = require('cors');
const proxy = require('express-http-proxy');

const app = express();

// ─── Global CORS ────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ─── Request Logger ──────────────────────────────────────────────────────────
app.use((req, _res, next) => {
  console.log(`[Gateway] ${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

// ─── Proxy Rules ─────────────────────────────────────────────────────────────
// Auth Service  → Port 5001
app.use('/api/auth', proxy(process.env.AUTH_SERVICE_URL || 'http://localhost:5001', {
  proxyReqPathResolver: (req) => `/api/auth${req.url === '/' ? '' : req.url}`,
}));

// Parking / Billing Service  → Port 5002
app.use('/api/parking', proxy(process.env.PARKING_SERVICE_URL || 'http://localhost:5002', {
  proxyReqPathResolver: (req) => `/api/parking${req.url === '/' ? '' : req.url}`,
}));
app.use('/api/billing', proxy(process.env.PARKING_SERVICE_URL || 'http://localhost:5002', {
  proxyReqPathResolver: (req) => `/api/billing${req.url === '/' ? '' : req.url}`,
}));

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'API Gateway',
    port: process.env.PORT || 5000,
    upstreams: {
      auth: process.env.AUTH_SERVICE_URL || 'http://localhost:5001',
      parking: process.env.PARKING_SERVICE_URL || 'http://localhost:5002',
    },
  });
});

// ─── Centralized Error Handler ────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[Gateway Error]', err.message);
  res.status(502).json({ message: 'Gateway error', error: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`API Gateway running on http://localhost:${PORT}`));
