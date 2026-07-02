import { db, one, many, run } from './db';
import type { BulletRow, SkillRow } from './types';

/** All skills attached to a bullet, ordered for display. */
export function skillsForBullet(bulletId: number) {
  return many<SkillRow>(
    `SELECT s.* FROM skills s
     JOIN bullet_skills bs ON bs.skill_id = s.id
     WHERE bs.bullet_id = ?
     ORDER BY s.sort_order, s.name`,
    bulletId,
  );
}

/** Bullets for one experience, hydrated with their skills. */
export function hydrateBulletsForExperience(experienceId: number) {
  const bullets = many<BulletRow>(
    'SELECT * FROM bullets WHERE experience_id = ? ORDER BY sort_order, id',
    experienceId,
  );
  return bullets.map((b) => ({
    ...b,
    is_favorite: !!b.is_favorite,
    skills: skillsForBullet(b.id),
  }));
}

/** Replace the full set of skill tags on a bullet. */
export function setBulletSkills(bulletId: number, skillIds: number[] | undefined) {
  if (!Array.isArray(skillIds)) return;
  run('DELETE FROM bullet_skills WHERE bullet_id = ?', bulletId);
  const ins = db.prepare('INSERT OR IGNORE INTO bullet_skills(bullet_id, skill_id) VALUES (?, ?)');
  for (const sid of skillIds) ins.run(bulletId, Number(sid));
}

/** A single bullet, hydrated with skills. */
export function getHydratedBullet(id: number) {
  const b = one<BulletRow>('SELECT * FROM bullets WHERE id = ?', id);
  if (!b) return undefined;
  return { ...b, is_favorite: !!b.is_favorite, skills: skillsForBullet(id) };
}
