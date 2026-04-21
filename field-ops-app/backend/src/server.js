import 'dotenv/config';
import express from 'express';
import cors from 'cors';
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

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/timecards', timecardRoutes);
app.use('/api/safety', safetyRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/projects', projectRoutes);

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));

async function initDb() {
  const schema = await readFile(join(__dirname, 'db/schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Database schema initialized');
}

const PORT = process.env.PORT || 4000;
initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`Field Ops API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
