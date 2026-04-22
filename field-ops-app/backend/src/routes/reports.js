import { Router } from 'express';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const { project_id, report_type, report_date, status } = req.query;
  let sql = `SELECT r.*, u.name as submitted_by_name, rv.name as reviewed_by_name
             FROM daily_reports r
             LEFT JOIN users u ON r.submitted_by = u.id
             LEFT JOIN users rv ON r.reviewed_by = rv.id
             WHERE 1=1`;
  const params = [];
  if (project_id) { params.push(project_id); sql += ` AND r.project_id = $${params.length}`; }
  if (report_type) { params.push(report_type); sql += ` AND r.report_type = $${params.length}`; }
  if (report_date) { params.push(report_date); sql += ` AND r.report_date = $${params.length}`; }
  if (status) { params.push(status); sql += ` AND r.status = $${params.length}`; }
  sql += ' ORDER BY r.report_date DESC, r.created_at DESC';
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
    const [reportResult, mediaResult] = await Promise.all([
      query(
        `SELECT r.*, u.name as submitted_by_name FROM daily_reports r LEFT JOIN users u ON r.submitted_by = u.id WHERE r.id = $1`,
        [req.params.id]
      ),
      query('SELECT * FROM report_media WHERE report_id = $1 ORDER BY created_at', [req.params.id]),
    ]);
    if (!reportResult.rows[0]) return res.status(404).json({ error: 'Report not found' });
    res.json({ ...reportResult.rows[0], media: mediaResult.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  const { project_id, report_type, report_date, weather, temperature, crew_count, work_summary, issues, next_day_plan, voice_transcript } = req.body;
  if (!project_id || !report_type || !report_date) {
    return res.status(400).json({ error: 'project_id, report_type, and report_date are required' });
  }
  try {
    const { rows } = await query(
      `INSERT INTO daily_reports (project_id, report_type, report_date, weather, temperature, crew_count, work_summary, issues, next_day_plan, voice_transcript, submitted_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [project_id, report_type, report_date, weather, temperature, crew_count, work_summary, issues, next_day_plan, voice_transcript, req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/:id', async (req, res) => {
  const { weather, temperature, crew_count, work_summary, issues, next_day_plan, voice_transcript, status } = req.body;
  const extras = status === 'submitted' ? ', submitted_at = NOW()' : '';
  const reviewer = ['reviewed', 'approved'].includes(status) ? req.user.id : null;
  try {
    const { rows } = await query(
      `UPDATE daily_reports
       SET weather=$1, temperature=$2, crew_count=$3, work_summary=$4, issues=$5, next_day_plan=$6, voice_transcript=$7, status=$8, reviewed_by=COALESCE($9, reviewed_by)${extras}
       WHERE id=$10 RETURNING *`,
      [weather, temperature, crew_count, work_summary, issues, next_day_plan, voice_transcript, status, reviewer, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Report not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/:id/media', async (req, res) => {
  const { file_url, file_type, caption } = req.body;
  if (!file_url) return res.status(400).json({ error: 'file_url is required' });
  try {
    const { rows } = await query(
      'INSERT INTO report_media (report_id, file_url, file_type, caption) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.params.id, file_url, file_type || 'photo', caption]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
