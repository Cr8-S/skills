import { Router } from 'express';
import { createReadStream, existsSync } from 'fs';
import { basename, resolve } from 'path';
import { query } from '../db/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { upload, UPLOAD_DIR } from '../middleware/upload.js';

const router = Router();
router.use(authenticate);

// ── Access control helper ─────────────────────────────────────────────────────
// Admins and PMs see all projects; everyone else sees only their own project.
function projectFilter(user) {
  if (['admin', 'pm'].includes(user.role)) return { sql: '', params: [] };
  return { sql: ' AND d.project_id = $PROJECT_ID', projectId: user.project_id };
}

async function assertDocumentAccess(documentId, user) {
  const { rows } = await query('SELECT project_id FROM documents WHERE id = $1', [documentId]);
  if (!rows[0]) return null;
  const doc = rows[0];
  if (['admin', 'pm'].includes(user.role)) return doc;
  if (doc.project_id !== user.project_id) return false;
  return doc;
}

// ── List documents ────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  const { project_id, type, status } = req.query;
  const pf = projectFilter(req.user);

  let sql = `SELECT d.id, d.project_id, d.type, d.number, d.title, d.revision,
                    d.status, d.description, d.original_filename, d.uploaded_by, d.created_at,
                    u.name AS uploaded_by_name
             FROM documents d
             LEFT JOIN users u ON d.uploaded_by = u.id
             WHERE 1=1`;
  const params = [];

  // Scope to user's project unless admin/pm
  if (pf.projectId) {
    params.push(pf.projectId);
    sql += ` AND d.project_id = $${params.length}`;
  }

  // Optional additional filters from query string
  if (project_id && ['admin', 'pm'].includes(req.user.role)) {
    params.push(project_id);
    sql += ` AND d.project_id = $${params.length}`;
  }
  if (type)   { params.push(type);   sql += ` AND d.type = $${params.length}`; }
  if (status) { params.push(status); sql += ` AND d.status = $${params.length}`; }

  sql += ' ORDER BY d.created_at DESC';
  try {
    const { rows } = await query(sql, params);
    // Never return file_path — the client must use /file endpoint
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Get single document metadata ──────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const access = await assertDocumentAccess(req.params.id, req.user);
    if (access === null) return res.status(404).json({ error: 'Document not found' });
    if (access === false) return res.status(403).json({ error: 'Access denied' });

    const { rows } = await query(
      `SELECT d.id, d.project_id, d.type, d.number, d.title, d.revision,
              d.status, d.description, d.original_filename, d.uploaded_by, d.created_at,
              u.name AS uploaded_by_name
       FROM documents d LEFT JOIN users u ON d.uploaded_by = u.id
       WHERE d.id = $1`,
      [req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Download file (auth-gated, project-scoped) ────────────────────────────────
router.get('/:id/file', async (req, res) => {
  try {
    const access = await assertDocumentAccess(req.params.id, req.user);
    if (access === null) return res.status(404).json({ error: 'Document not found' });
    if (access === false) return res.status(403).json({ error: 'Access denied' });

    const { rows } = await query('SELECT file_path, original_filename FROM documents WHERE id = $1', [req.params.id]);
    const doc = rows[0];
    if (!doc?.file_path) return res.status(404).json({ error: 'No file attached to this document' });

    // Resolve safely — use only the basename to prevent path traversal
    const safePath = resolve(UPLOAD_DIR, basename(doc.file_path));
    if (!existsSync(safePath)) return res.status(404).json({ error: 'File not found on server' });

    // Log the access
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress;
    await query(
      'INSERT INTO document_access_log (document_id, user_id, action, ip_address) VALUES ($1,$2,$3,$4)',
      [req.params.id, req.user.id, 'download', ip]
    );

    res.setHeader('Content-Disposition', `attachment; filename="${doc.original_filename || basename(safePath)}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    createReadStream(safePath).pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Upload file to an existing document ──────────────────────────────────────
router.post('/:id/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' });
  try {
    const access = await assertDocumentAccess(req.params.id, req.user);
    if (access === null) return res.status(404).json({ error: 'Document not found' });
    if (access === false) return res.status(403).json({ error: 'Access denied' });

    const { rows } = await query(
      'UPDATE documents SET file_path=$1, original_filename=$2 WHERE id=$3 RETURNING id, title, original_filename',
      [req.file.filename, req.file.originalname, req.params.id]
    );

    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress;
    await query(
      'INSERT INTO document_access_log (document_id, user_id, action, ip_address) VALUES ($1,$2,$3,$4)',
      [req.params.id, req.user.id, 'upload', ip]
    );

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Create document record ────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { project_id, type, number, title, revision, status, description } = req.body;
  if (!project_id || !type || !title) {
    return res.status(400).json({ error: 'project_id, type, and title are required' });
  }
  // Non-admin/pm users can only create docs for their own project
  if (!['admin', 'pm'].includes(req.user.role) && Number(project_id) !== req.user.project_id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  try {
    const { rows } = await query(
      `INSERT INTO documents (project_id, type, number, title, revision, status, description, uploaded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, project_id, type, number, title, revision, status, description, created_at`,
      [project_id, type, number, title, revision || 'A', status || 'active', description, req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Update document metadata ──────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  const { title, number, revision, status, description } = req.body;
  try {
    const access = await assertDocumentAccess(req.params.id, req.user);
    if (access === null) return res.status(404).json({ error: 'Document not found' });
    if (access === false) return res.status(403).json({ error: 'Access denied' });

    const { rows } = await query(
      'UPDATE documents SET title=$1, number=$2, revision=$3, status=$4, description=$5 WHERE id=$6 RETURNING id, title, number, revision, status, description',
      [title, number, revision, status, description, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── Delete document (pm/admin only) ──────────────────────────────────────────
router.delete('/:id', requireRole('pm', 'admin'), async (req, res) => {
  try {
    const { rowCount } = await query('DELETE FROM documents WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Document not found' });
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
