import { Router } from 'express';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const { project_id, worker_id, work_date, status } = req.query;
  let sql = `SELECT tc.*, u.name as worker_name, a.name as approved_by_name
             FROM time_cards tc
             LEFT JOIN users u ON tc.worker_id = u.id
             LEFT JOIN users a ON tc.approved_by = a.id
             WHERE 1=1`;
  const params = [];
  if (project_id) { params.push(project_id); sql += ` AND tc.project_id = $${params.length}`; }
  if (worker_id) { params.push(worker_id); sql += ` AND tc.worker_id = $${params.length}`; }
  if (work_date) { params.push(work_date); sql += ` AND tc.work_date = $${params.length}`; }
  if (status) { params.push(status); sql += ` AND tc.status = $${params.length}`; }
  sql += ' ORDER BY tc.work_date DESC';
  try {
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  const { project_id, worker_id, work_date, regular_hours, overtime_hours, doubletime_hours, cost_code, work_description } = req.body;
  if (!project_id || !work_date) {
    return res.status(400).json({ error: 'project_id and work_date are required' });
  }
  const workerIdToUse = worker_id || req.user.id;
  try {
    const { rows } = await query(
      `INSERT INTO time_cards (project_id, worker_id, work_date, regular_hours, overtime_hours, doubletime_hours, cost_code, work_description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [project_id, workerIdToUse, work_date, regular_hours || 0, overtime_hours || 0, doubletime_hours || 0, cost_code, work_description]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id', async (req, res) => {
  const { regular_hours, overtime_hours, doubletime_hours, cost_code, work_description, status } = req.body;
  const approvedBy = ['approved', 'rejected'].includes(status) ? req.user.id : null;
  const approvedAt = status === 'approved' ? 'NOW()' : 'NULL';
  try {
    const { rows } = await query(
      `UPDATE time_cards
       SET regular_hours=$1, overtime_hours=$2, doubletime_hours=$3, cost_code=$4, work_description=$5, status=$6,
           approved_by=COALESCE($7, approved_by), approved_at=${approvedAt}
       WHERE id=$8 RETURNING *`,
      [regular_hours, overtime_hours, doubletime_hours, cost_code, work_description, status, approvedBy, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Time card not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { rowCount } = await query('DELETE FROM time_cards WHERE id=$1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Time card not found' });
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
