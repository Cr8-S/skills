import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import pool from './db/index.js';

import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';
import reportRoutes from './routes/reports.js';
import timecardRoutes from './routes/timecards.js';
import safetyRoutes from './routes/safety.js';
import resourceRoutes from './routes/resources.js';
import projectRoutes from './routes/projects.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginEmbedderPolicy: false, // allow PDF viewer iframes
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'"],
      styleSrc:   ["'self'", "'unsafe-inline'"],
      imgSrc:     ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      objectSrc:  ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
}));

// ── CORS — only allow the configured origin ───────────────────────────────────
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

app.use(cors({
  origin: (origin, cb) => {
    // allow server-to-server (no origin) and explicitly listed origins
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
}));

// ── Rate limiting ─────────────────────────────────────────────────────────────
// Tight limit on auth to slow brute-force attempts
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests — try again later' },
});

// General API limit
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(express.json({ limit: '1mb' }));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/documents', apiLimiter, documentRoutes);
app.use('/api/reports',   apiLimiter, reportRoutes);
app.use('/api/timecards', apiLimiter, timecardRoutes);
app.use('/api/safety',    apiLimiter, safetyRoutes);
app.use('/api/resources', apiLimiter, resourceRoutes);
app.use('/api/projects',  apiLimiter, projectRoutes);

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));

// Block any direct access to uploads — files are only served through /api/documents/:id/file
app.use('/uploads', (_, res) => res.status(403).json({ error: 'Forbidden' }));

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  if (err.message?.startsWith('CORS:')) return res.status(403).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── DB init + start ───────────────────────────────────────────────────────────
async function initDb() {
  const schema = await readFile(join(__dirname, 'db/schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Database schema initialized');
}

const PORT = process.env.PORT || 4000;
initDb()
  .then(() => app.listen(PORT, '0.0.0.0', () =>
    console.log(`Field Ops API on port ${PORT}`)
  ))
  .catch((err) => { console.error('DB init failed:', err); process.exit(1); });
