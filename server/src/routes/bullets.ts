import { Router, type Request, type Response } from 'express';
import { db, one, many, run } from '../db';
import { skillsForBullet, setBulletSkills, getHydratedBullet } from '../mappers';
import type { BulletRow } from '../types';

const r = Router();

/**
 * The library browse endpoint.
 *   ?q=text            full-text-ish search on bullet body
 *   ?skills=1,2,3      filter by skill ids
 *   ?match=any|all     any (default) = matches any selected skill; all = matches every one
 *   ?favorite=1        only favorites
 *   ?sort=experience|recent|alpha
 */
r.get('/', (req: Request, res: Response) => {
  const q = req.query as any;
  const params: unknown[] = [];

  let sql = `
    SELECT b.*, e.org AS exp_org, e.title AS exp_title, e.kind AS exp_kind,
           (SELECT COUNT(DISTINCT sec.version_id)
            FROM section_items si JOIN sections sec ON sec.id = si.section_id
            WHERE si.bullet_id = b.id) AS used_in_versions
    FROM bullets b
    JOIN experiences e ON e.id = b.experience_id`;

  const skillIds: number[] = q.skills
    ? String(q.skills).split(',').map((s: string) => Number(s.trim())).filter((n: number) => Number.isFinite(n) && n > 0)
    : [];

  if (skillIds.length) {
    sql += ` JOIN bullet_skills bsf ON bsf.bullet_id = b.id AND bsf.skill_id IN (${skillIds.map(() => '?').join(',')})`;
    params.push(...skillIds);
  }

  const where: string[] = [];
  if (q.q) { where.push('b.text LIKE ?'); params.push(`%${q.q}%`); }
  if (q.favorite === '1' || q.favorite === 'true') where.push('b.is_favorite = 1');
  if (where.length) sql += ' WHERE ' + where.join(' AND ');

  if (skillIds.length) {
    sql += ' GROUP BY b.id';
    if (q.match === 'all') sql += ` HAVING COUNT(DISTINCT bsf.skill_id) = ${skillIds.length}`;
  }

  const order =
    q.sort === 'alpha' ? 'b.text COLLATE NOCASE ASC' :
    q.sort === 'recent' ? 'b.updated_at DESC' :
    'e.sort_order, e.is_current DESC, b.sort_order, b.id';
  sql += ` ORDER BY ${order}`;

  const rows = many<BulletRow & { exp_org: string; exp_title: string; exp_kind: string; used_in_versions: number }>(sql, ...params);
  res.json(rows.map(({ exp_org, exp_title, exp_kind, ...b }) => {
    const experience = { id: b.experience_id, org: exp_org, title: exp_title, kind: exp_kind };
    return { ...b, is_favorite: !!b.is_favorite, experience, skills: skillsForBullet(b.id) };
  }));
});

r.post('/', (req: Request, res: Response) => {
  const b = req.body ?? {};
  if (!b.experience_id || !b.text) {
    res.status(400).json({ error: 'experience_id and text are required' });
    return;
  }
  const tx = db.transaction(() => {
    const info = run(
      'INSERT INTO bullets(experience_id, text, metric, sort_order) VALUES (?,?,?,?)',
      b.experience_id, b.text, b.metric, b.sort_order ?? 0,
    );
    const id = Number(info.lastInsertRowid);
    setBulletSkills(id, b.skillIds);
    return id;
  });
  res.status(201).json(getHydratedBullet(tx()));
});

r.put('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const cur = one<BulletRow>('SELECT * FROM bullets WHERE id = ?', id);
  if (!cur) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  const b = req.body ?? {};
  const tx = db.transaction(() => {
    run(
      `UPDATE bullets SET text=?, metric=?, sort_order=?, is_favorite=?, updated_at=datetime('now') WHERE id=?`,
      b.text ?? cur.text, b.metric === undefined ? cur.metric : b.metric, b.sort_order ?? cur.sort_order,
      b.is_favorite === undefined ? cur.is_favorite : (b.is_favorite ? 1 : 0), id,
    );
    if (b.skillIds !== undefined) setBulletSkills(id, b.skillIds);
  });
  tx();
  res.json(getHydratedBullet(id));
});

r.delete('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const cur = one<BulletRow>('SELECT * FROM bullets WHERE id = ?', id);
  if (!cur) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  db.transaction(() => {
    // keep composed resume lines readable: freeze the bullet's text into any
    // items that were still inheriting it before the FK sets bullet_id NULL
    const materialized = run(
      'UPDATE section_items SET override_text = ? WHERE bullet_id = ? AND override_text IS NULL',
      cur.text, id,
    );
    run('DELETE FROM bullets WHERE id = ?', id);
    console.log(`[server] deleted bullet ${id}; materialized text into ${materialized.changes} section item(s)`);
  })();
  res.status(204).end();
});

export default r;
