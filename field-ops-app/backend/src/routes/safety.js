import { Router } from 'express';
import { query } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// Toolbox Talks
router.get('/talks', async (req, res) => {
  const { project_id } = req.query;
  let sql = `SELECT t.*, u.name as presenter_name FROM toolbox_talks t LEFT JOIN users u ON t.presenter_id = u.id WHERE 1=1`;
  const params = [];
  if (project_id) { params.push(project_id); sql += ` AND t.project_id = $${params.length}`; }
  sql += ' ORDER BY t.talk_date DESC';
  try {
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/talks', async (req, res) => {
  const { project_id, talk_date, topic, content, attendee_count } = req.body;
  if (!project_id || !talk_date || !topic) {
    return res.status(400).json({ error: 'project_id, talk_date, and topic are required' });
  }
  try {
    const { rows } = await query(
      `INSERT INTO toolbox_talks (project_id, talk_date, topic, presenter_id, content, attendee_count)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [project_id, talk_date, topic, req.user.id, content, attendee_count || 0]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Safety Reports / Incidents / Inspections
router.get('/reports', async (req, res) => {
  const { project_id, report_type, status, severity } = req.query;
  let sql = `SELECT sr.*, u.name as reported_by_name FROM safety_reports sr LEFT JOIN users u ON sr.reported_by = u.id WHERE 1=1`;
  const params = [];
  if (project_id) { params.push(project_id); sql += ` AND sr.project_id = $${params.length}`; }
  if (report_type) { params.push(report_type); sql += ` AND sr.report_type = $${params.length}`; }
  if (status) { params.push(status); sql += ` AND sr.status = $${params.length}`; }
  if (severity) { params.push(severity); sql += ` AND sr.severity = $${params.length}`; }
  sql += ' ORDER BY sr.report_date DESC, sr.created_at DESC';
  try {
    const { rows } = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/reports', async (req, res) => {
  const { project_id, report_date, report_type, severity, location, description, corrective_action, osha_recordable } = req.body;
  if (!project_id || !report_date || !report_type || !description) {
    return res.status(400).json({ error: 'project_id, report_date, report_type, and description are required' });
  }
  try {
    const { rows } = await query(
      `INSERT INTO safety_reports (project_id, report_date, report_type, severity, location, description, corrective_action, osha_recordable, reported_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [project_id, report_date, report_type, severity || 'low', location, description, corrective_action, osha_recordable || false, req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.put('/reports/:id', async (req, res) => {
  const { description, corrective_action, severity, status, osha_recordable } = req.body;
  const closedAt = status === 'closed' ? 'NOW()' : 'NULL';
  try {
    const { rows } = await query(
      `UPDATE safety_reports SET description=$1, corrective_action=$2, severity=$3, status=$4, osha_recordable=$5, closed_at=${closedAt} WHERE id=$6 RETURNING *`,
      [description, corrective_action, severity, status, osha_recordable, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Safety report not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
