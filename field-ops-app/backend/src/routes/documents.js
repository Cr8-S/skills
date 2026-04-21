import { Router } from 'express';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const { project_id, type, status } = req.query;
  let sql = 'SELECT d.*, u.name as uploaded_by_name FROM documents d LEFT JOIN users u ON d.uploaded_by = u.id WHERE 1=1';
  const params = [];
  if (project_id) { params.push(project_id); sql += ` AND d.project_id = $${params.length}`; }
  if (type) { params.push(type); sql += ` AND d.type = $${params.length}`; }
  if (status) { params.push(status); sql += ` AND d.status = $${params.length}`; }
  sql += ' ORDER BY d.created_at DESC';
  try {
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows } = await query(
      'SELECT d.*, u.name as uploaded_by_name FROM documents d LEFT JOIN users u ON d.uploaded_by = u.id WHERE d.id = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Document not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  const { project_id, type, number, title, revision, status, description, file_url } = req.body;
  if (!project_id || !type || !title) {
    return res.status(400).json({ error: 'project_id, type, and title are required' });
  }
  try {
    const { rows } = await query(
      'INSERT INTO documents (project_id, type, number, title, revision, status, description, file_url, uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
      [project_id, type, number, title, revision || 'A', status || 'active', description, file_url, req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id', async (req, res) => {
  const { title, number, revision, status, description, file_url } = req.body;
  try {
    const { rows } = await query(
      'UPDATE documents SET title=$1, number=$2, revision=$3, status=$4, description=$5, file_url=$6 WHERE id=$7 RETURNING *',
      [title, number, revision, status, description, file_url, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Document not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', async (req, res) => {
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
