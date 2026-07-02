import { Router, type Request, type Response } from 'express';
import { db, one, many, run } from '../db';
import { hydrateBulletsForExperience } from '../mappers';
import type { ExperienceRow } from '../types';

const r = Router();

function shapeExperience(e: ExperienceRow) {
  return { ...e, is_current: !!e.is_current, bullets: hydrateBulletsForExperience(e.id) };
}

// All experiences, each with its hydrated bullets. Most recent / current first.
r.get('/', (_req: Request, res: Response) => {
  const exps = many<ExperienceRow>(`
    SELECT * FROM experiences
    ORDER BY sort_order, is_current DESC, COALESCE(end_date, '9999') DESC, start_date DESC, id DESC
  `);
  res.json(exps.map(shapeExperience));
});

r.get('/:id', (req: Request, res: Response) => {
  const e = one<ExperienceRow>('SELECT * FROM experiences WHERE id = ?', Number(req.params.id));
  if (!e) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  res.json(shapeExperience(e));
});

r.post('/', (req: Request, res: Response) => {
  const b = req.body ?? {};
  if (!b.org || !b.title) {
    res.status(400).json({ error: 'org and title are required' });
    return;
  }
  const info = run(
    `INSERT INTO experiences(org, title, location, start_date, end_date, is_current, summary, kind, sort_order)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    b.org, b.title, b.location, b.start_date, b.end_date,
    b.is_current ? 1 : 0, b.summary, b.kind ?? 'work', b.sort_order ?? 0,
  );
  const e = one<ExperienceRow>('SELECT * FROM experiences WHERE id = ?', info.lastInsertRowid)!;
  res.status(201).json(shapeExperience(e));
});

r.put('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const cur = one<ExperienceRow>('SELECT * FROM experiences WHERE id = ?', id);
  if (!cur) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  const b = req.body ?? {};
  run(
    `UPDATE experiences
     SET org=?, title=?, location=?, start_date=?, end_date=?, is_current=?, summary=?, kind=?, sort_order=?, updated_at=datetime('now')
     WHERE id=?`,
    b.org ?? cur.org, b.title ?? cur.title,
    b.location === undefined ? cur.location : b.location,
    b.start_date === undefined ? cur.start_date : b.start_date,
    b.end_date === undefined ? cur.end_date : b.end_date,
    b.is_current === undefined ? cur.is_current : (b.is_current ? 1 : 0),
    b.summary === undefined ? cur.summary : b.summary,
    b.kind ?? cur.kind, b.sort_order ?? cur.sort_order, id,
  );
  res.json(shapeExperience(one<ExperienceRow>('SELECT * FROM experiences WHERE id = ?', id)!));
});

r.delete('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const cur = one<Pick<ExperienceRow, 'id'>>('SELECT id FROM experiences WHERE id = ?', id);
  if (!cur) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  db.transaction(() => {
    // deleting an experience cascades to its bullets; freeze each bullet's text
    // into any items still inheriting it so composed resumes don't go blank
    const materialized = run(
      `UPDATE section_items
       SET override_text = (SELECT text FROM bullets WHERE bullets.id = section_items.bullet_id)
       WHERE override_text IS NULL
         AND bullet_id IN (SELECT id FROM bullets WHERE experience_id = ?)`,
      id,
    );
    run('DELETE FROM experiences WHERE id = ?', id);
    console.log(`[server] deleted experience ${id}; materialized text into ${materialized.changes} section item(s)`);
  })();
  res.status(204).end();
});

export default r;
