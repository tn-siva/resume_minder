import { Router, type Request, type Response } from 'express';
import { one, many, run } from '../db';
import type { SkillRow } from '../types';

const r = Router();

// List all skills with how many bullets carry each.
r.get('/', (_req: Request, res: Response) => {
  const rows = many<SkillRow & { bullet_count: number }>(`
    SELECT s.*,
           (SELECT COUNT(*) FROM bullet_skills bs WHERE bs.skill_id = s.id) AS bullet_count
    FROM skills s
    ORDER BY s.sort_order, s.name
  `);
  res.json(rows);
});

r.post('/', (req: Request, res: Response) => {
  const b = req.body ?? {};
  if (!b.name) {
    res.status(400).json({ error: 'name is required' });
    return;
  }
  try {
    const info = run(
      'INSERT INTO skills(name, category, color, sort_order) VALUES (?,?,?,?)',
      b.name, b.category, b.color, b.sort_order ?? 0,
    );
    res.status(201).json(one<SkillRow>('SELECT * FROM skills WHERE id = ?', info.lastInsertRowid));
  } catch (e: any) {
    res.status(409).json({ error: e.message });
  }
});

r.put('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const cur = one<SkillRow>('SELECT * FROM skills WHERE id = ?', id);
  if (!cur) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  const b = req.body ?? {};
  try {
    run(
      'UPDATE skills SET name=?, category=?, color=?, sort_order=? WHERE id=?',
      b.name ?? cur.name,
      b.category === undefined ? cur.category : b.category,
      b.color === undefined ? cur.color : b.color,
      b.sort_order ?? cur.sort_order, id,
    );
  } catch (e: any) {
    res.status(409).json({ error: e.message });
    return;
  }
  res.json(one<SkillRow>('SELECT * FROM skills WHERE id = ?', id));
});

r.delete('/:id', (req: Request, res: Response) => {
  run('DELETE FROM skills WHERE id = ?', Number(req.params.id));
  res.status(204).end();
});

export default r;
