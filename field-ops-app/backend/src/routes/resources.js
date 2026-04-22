import { Router } from 'express';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const { project_id, request_type, status, priority } = req.query;
  let sql = `SELECT rr.*, u.name as requested_by_name, a.name as approved_by_name
             FROM resource_requests rr
             LEFT JOIN users u ON rr.requested_by = u.id
             LEFT JOIN users a ON rr.approved_by = a.id
             WHERE 1=1`;
  const params = [];
  if (project_id) { params.push(project_id); sql += ` AND rr.project_id = $${params.length}`; }
  if (request_type) { params.push(request_type); sql += ` AND rr.request_type = $${params.length}`; }
  if (status) { params.push(status); sql += ` AND rr.status = $${params.length}`; }
  if (priority) { params.push(priority); sql += ` AND rr.priority = $${params.length}`; }
  sql += ' ORDER BY rr.priority DESC, rr.created_at DESC';
  try {
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  const { project_id, request_type, description, quantity, unit, needed_by, cost_code, priority, notes } = req.body;
  if (!project_id || !request_type || !description) {
    return res.status(400).json({ error: 'project_id, request_type, and description are required' });
  }
  try {
    const { rows } = await query(
      `INSERT INTO resource_requests (project_id, request_type, description, quantity, unit, needed_by, cost_code, priority, notes, requested_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [project_id, request_type, description, quantity, unit, needed_by, cost_code, priority || 'normal', notes, req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id', async (req, res) => {
  const { description, quantity, unit, needed_by, cost_code, priority, notes, status } = req.body;
  const approvedBy = ['approved', 'rejected'].includes(status) ? req.user.id : null;
  const approvedAt = status === 'approved' ? 'NOW()' : 'NULL';
  try {
    const { rows } = await query(
      `UPDATE resource_requests
       SET description=$1, quantity=$2, unit=$3, needed_by=$4, cost_code=$5, priority=$6, notes=$7, status=$8,
           approved_by=COALESCE($9, approved_by), approved_at=${approvedAt}
       WHERE id=$10 RETURNING *`,
      [description, quantity, unit, needed_by, cost_code, priority, notes, status, approvedBy, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Resource request not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
