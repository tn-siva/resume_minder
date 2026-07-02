import { Router, type Request, type Response } from 'express';
import { one, many, run } from '../db';
import type { ApplicationRow } from '../types';

const r = Router();

// Applications, joined to the version that was used.
r.get('/', (_req: Request, res: Response) => {
  res.json(many<ApplicationRow & { version_name: string | null }>(`
    SELECT a.*, v.name AS version_name
    FROM applications a
    LEFT JOIN resume_versions v ON v.id = a.version_id
    ORDER BY COALESCE(a.applied_at, a.created_at) DESC, a.id DESC
  `));
});

r.post('/', (req: Request, res: Response) => {
  const b = req.body ?? {};
  if (!b.company || !b.role) { res.status(400).json({ error: 'company and role are required' }); return; }
  const info = run(
    `INSERT INTO applications(company, role, job_url, location, version_id, status, applied_at, notes)
     VALUES (?,?,?,?,?,?,?,?)`,
    b.company, b.role, b.job_url, b.location, b.version_id, b.status ?? 'applied', b.applied_at, b.notes,
  );
  res.status(201).json(one<ApplicationRow>('SELECT * FROM applications WHERE id = ?', info.lastInsertRowid));
});

r.put('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const cur = one<ApplicationRow>('SELECT * FROM applications WHERE id = ?', id);
  if (!cur) { res.status(404).json({ error: 'not found' }); return; }
  const b = req.body ?? {};
  run(
    `UPDATE applications
     SET company=?, role=?, job_url=?, location=?, version_id=?, status=?, applied_at=?, notes=?, updated_at=datetime('now')
     WHERE id=?`,
    b.company ?? cur.company, b.role ?? cur.role,
    b.job_url === undefined ? cur.job_url : b.job_url,
    b.location === undefined ? cur.location : b.location,
    b.version_id === undefined ? cur.version_id : b.version_id,
    b.status ?? cur.status,
    b.applied_at === undefined ? cur.applied_at : b.applied_at,
    b.notes === undefined ? cur.notes : b.notes, id,
  );
  res.json(one<ApplicationRow>('SELECT * FROM applications WHERE id = ?', id));
});

r.delete('/:id', (req: Request, res: Response) => {
  run('DELETE FROM applications WHERE id = ?', Number(req.params.id));
  res.status(204).end();
});

// Lightweight analytics rollups for the dashboard.
r.get('/stats/summary', (_req: Request, res: Response) => {
  res.json({
    byStatus: many<{ status: string; count: number }>('SELECT status, COUNT(*) AS count FROM applications GROUP BY status'),
    byVersion: many<{ version_id: number; version_name: string; applications: number }>(`
      SELECT v.id AS version_id, v.name AS version_name, COUNT(a.id) AS applications
      FROM resume_versions v LEFT JOIN applications a ON a.version_id = v.id
      GROUP BY v.id ORDER BY applications DESC`),
    total: one<{ n: number }>('SELECT COUNT(*) AS n FROM applications')?.n ?? 0,
  });
});

export default r;
