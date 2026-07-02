import { Router, type Request, type Response } from 'express';
import { one, run } from '../db';
import type { ProfileRow } from '../types';

const r = Router();

const FIELDS = ['full_name', 'headline', 'email', 'phone', 'location', 'website', 'linkedin', 'github'] as const;

// Single-row profile (the candidate's identity, shared across all versions).
r.get('/', (_req: Request, res: Response) => {
  res.json(one<ProfileRow>('SELECT * FROM profile WHERE id = 1'));
});

r.put('/', (req: Request, res: Response) => {
  const cur = one<ProfileRow>('SELECT * FROM profile WHERE id = 1');
  const b = req.body ?? {};
  const vals = FIELDS.map((f) => (b[f] === undefined ? cur?.[f] ?? null : b[f]));
  run(`UPDATE profile SET ${FIELDS.map((f) => `${f}=?`).join(', ')}, updated_at=datetime('now') WHERE id = 1`, ...vals);
  res.json(one<ProfileRow>('SELECT * FROM profile WHERE id = 1'));
});

export default r;
