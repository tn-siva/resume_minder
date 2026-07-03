import { Router, type Request, type Response } from 'express';
import { db, one, many, run } from '../db';
import { skillsForBullet } from '../mappers';
import { renderResumeHTML } from '../render/resumeTemplate';
import { htmlToPdf } from '../render/pdf';
import type { BulletRow, ExperienceRow, ProfileRow, ResumeVersionRow, SectionItemRow, SectionRow } from '../types';

const r = Router();

/** Section/item mutations should surface on the Versions page, which sorts by updated_at. */
function touchVersion(versionId: number) {
  run(`UPDATE resume_versions SET updated_at = datetime('now') WHERE id = ?`, versionId);
}

/** A version resolved down to sections -> items -> the effective bullet text. */
function getFullVersion(id: number) {
  const v = one<ResumeVersionRow>('SELECT * FROM resume_versions WHERE id = ?', id);
  if (!v) return undefined;
  const sections = many<SectionRow>('SELECT * FROM sections WHERE version_id = ? ORDER BY sort_order, id', id).map((s) => {
    const items = many<SectionItemRow>('SELECT * FROM section_items WHERE section_id = ? ORDER BY sort_order, id', s.id).map((it) => {
      const bullet = it.bullet_id ? one<BulletRow>('SELECT * FROM bullets WHERE id = ?', it.bullet_id) : undefined;
      const exp = bullet
        ? one<Pick<ExperienceRow, 'id' | 'org' | 'title' | 'location' | 'start_date' | 'end_date' | 'is_current'>>(
            'SELECT id, org, title, location, start_date, end_date, is_current FROM experiences WHERE id = ?',
            bullet.experience_id,
          )
        : undefined;
      const bulletOut = bullet
        ? {
            ...bullet,
            is_favorite: !!bullet.is_favorite,
            skills: skillsForBullet(bullet.id),
            experience: exp ? { ...exp, is_current: !!exp.is_current } : null,
          }
        : null;
      return { ...it, text: it.override_text ?? bullet?.text ?? '', bullet: bulletOut };
    });
    return { ...s, items };
  });
  return { ...v, sections };
}

// --- versions ---------------------------------------------------------------
r.get('/', (_req: Request, res: Response) => {
  res.json(many<ResumeVersionRow & { section_count: number; item_count: number; application_count: number }>(`
    SELECT v.*,
           (SELECT COUNT(*) FROM sections s WHERE s.version_id = v.id) AS section_count,
           (SELECT COUNT(*) FROM section_items si JOIN sections s ON s.id = si.section_id WHERE s.version_id = v.id) AS item_count,
           (SELECT COUNT(*) FROM applications a WHERE a.version_id = v.id) AS application_count
    FROM resume_versions v
    ORDER BY v.updated_at DESC, v.id DESC
  `));
});

r.get('/:id', (req: Request, res: Response) => {
  const v = getFullVersion(Number(req.params.id));
  if (!v) { res.status(404).json({ error: 'not found' }); return; }
  res.json(v);
});

r.post('/', (req: Request, res: Response) => {
  const b = req.body ?? {};
  if (!b.name) { res.status(400).json({ error: 'name is required' }); return; }
  const info = run(
    'INSERT INTO resume_versions(name, target_role, target_company, notes, theme) VALUES (?,?,?,?,?)',
    b.name, b.target_role, b.target_company, b.notes, b.theme ?? 'classic',
  );
  res.status(201).json(getFullVersion(Number(info.lastInsertRowid)));
});

r.put('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const cur = one<ResumeVersionRow>('SELECT * FROM resume_versions WHERE id = ?', id);
  if (!cur) { res.status(404).json({ error: 'not found' }); return; }
  const b = req.body ?? {};
  run(
    `UPDATE resume_versions SET name=?, target_role=?, target_company=?, notes=?, theme=?, updated_at=datetime('now') WHERE id=?`,
    b.name ?? cur.name,
    b.target_role === undefined ? cur.target_role : b.target_role,
    b.target_company === undefined ? cur.target_company : b.target_company,
    b.notes === undefined ? cur.notes : b.notes,
    b.theme ?? cur.theme, id,
  );
  res.json(getFullVersion(id));
});

r.delete('/:id', (req: Request, res: Response) => {
  run('DELETE FROM resume_versions WHERE id = ?', Number(req.params.id));
  res.status(204).end();
});

// Deep-copy a version, its sections and items.
r.post('/:id/duplicate', (req: Request, res: Response) => {
  const srcId = Number(req.params.id);
  const src = one<ResumeVersionRow>('SELECT * FROM resume_versions WHERE id = ?', srcId);
  if (!src) { res.status(404).json({ error: 'not found' }); return; }
  const newId = db.transaction(() => {
    const info = run(
      'INSERT INTO resume_versions(name, target_role, target_company, notes, theme) VALUES (?,?,?,?,?)',
      `${src.name} (copy)`, src.target_role, src.target_company, src.notes, src.theme,
    );
    const vid = Number(info.lastInsertRowid);
    for (const s of many<SectionRow>('SELECT * FROM sections WHERE version_id = ? ORDER BY sort_order, id', srcId)) {
      const sInfo = run('INSERT INTO sections(version_id, type, title, sort_order) VALUES (?,?,?,?)', vid, s.type, s.title, s.sort_order);
      const sid = Number(sInfo.lastInsertRowid);
      for (const it of many<SectionItemRow>('SELECT * FROM section_items WHERE section_id = ? ORDER BY sort_order, id', s.id)) {
        run('INSERT INTO section_items(section_id, bullet_id, override_text, sort_order) VALUES (?,?,?,?)', sid, it.bullet_id, it.override_text, it.sort_order);
      }
    }
    return vid;
  })();
  res.status(201).json(getFullVersion(newId));
});

// Render this version to PDF (append ?format=html to inspect the markup, ?theme= to override).
r.get('/:id/export.pdf', async (req: Request, res: Response) => {
  const v = getFullVersion(Number(req.params.id));
  if (!v) { res.status(404).json({ error: 'not found' }); return; }
  const profile = one<ProfileRow>('SELECT * FROM profile WHERE id = 1') ?? {};
  const theme = (req.query.theme as string) || v.theme || 'classic';
  const html = renderResumeHTML(v, profile, theme);
  if (req.query.format === 'html') { res.type('html').send(html); return; }
  try {
    const start = Date.now();
    const pdf = await htmlToPdf(html);
    console.log(`[pdf] rendered "${v.name}" (${Math.round(pdf.length / 1024)}kB, ${Date.now() - start}ms)`);
    const safe = String(v.name || 'resume').replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60) || 'resume';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safe}.pdf"`);
    res.send(pdf);
  } catch (e: any) {
    console.error(`[pdf] render failed for "${v.name}": ${e?.message ?? e}`);
    res.status(500).json({ error: 'PDF render failed: ' + (e?.message ?? String(e)) });
  }
});

// --- sections ---------------------------------------------------------------
r.post('/:id/sections', (req: Request, res: Response) => {
  const versionId = Number(req.params.id);
  const b = req.body ?? {};
  if (!b.type || !b.title) { res.status(400).json({ error: 'type and title are required' }); return; }
  const next = one<{ n: number }>('SELECT COALESCE(MAX(sort_order)+1,0) AS n FROM sections WHERE version_id=?', versionId);
  run('INSERT INTO sections(version_id, type, title, sort_order) VALUES (?,?,?,?)', versionId, b.type, b.title, b.sort_order ?? next?.n ?? 0);
  touchVersion(versionId);
  res.status(201).json(getFullVersion(versionId));
});

r.patch('/sections/:sid', (req: Request, res: Response) => {
  const sid = Number(req.params.sid);
  const cur = one<SectionRow>('SELECT * FROM sections WHERE id = ?', sid);
  if (!cur) { res.status(404).json({ error: 'not found' }); return; }
  const b = req.body ?? {};
  run('UPDATE sections SET type=?, title=?, sort_order=? WHERE id=?',
    b.type ?? cur.type, b.title ?? cur.title, b.sort_order ?? cur.sort_order, sid);
  touchVersion(cur.version_id);
  res.json(getFullVersion(cur.version_id));
});

r.delete('/sections/:sid', (req: Request, res: Response) => {
  const cur = one<Pick<SectionRow, 'version_id'>>('SELECT version_id FROM sections WHERE id = ?', Number(req.params.sid));
  run('DELETE FROM sections WHERE id = ?', Number(req.params.sid));
  if (cur) touchVersion(cur.version_id);
  res.json(cur ? getFullVersion(cur.version_id) : { ok: true });
});

r.put('/:id/sections/order', (req: Request, res: Response) => {
  const versionId = Number(req.params.id);
  const ids: number[] = req.body?.ids ?? [];
  db.transaction(() => {
    ids.forEach((sid, i) => run('UPDATE sections SET sort_order=? WHERE id=? AND version_id=?', i, sid, versionId));
    touchVersion(versionId);
  })();
  res.json(getFullVersion(versionId));
});

// --- items ------------------------------------------------------------------
r.post('/sections/:sid/items', (req: Request, res: Response) => {
  const sid = Number(req.params.sid);
  const section = one<Pick<SectionRow, 'version_id'>>('SELECT version_id FROM sections WHERE id = ?', sid);
  if (!section) { res.status(404).json({ error: 'section not found' }); return; }
  const b = req.body ?? {};
  const next = one<{ n: number }>('SELECT COALESCE(MAX(sort_order)+1,0) AS n FROM section_items WHERE section_id=?', sid);
  run('INSERT INTO section_items(section_id, bullet_id, override_text, sort_order) VALUES (?,?,?,?)',
    sid, b.bullet_id, b.override_text, b.sort_order ?? next?.n ?? 0);
  touchVersion(section.version_id);
  res.status(201).json(getFullVersion(section.version_id));
});

r.patch('/items/:iid', (req: Request, res: Response) => {
  const iid = Number(req.params.iid);
  const cur = one<SectionItemRow>('SELECT * FROM section_items WHERE id = ?', iid);
  if (!cur) { res.status(404).json({ error: 'not found' }); return; }
  const b = req.body ?? {};
  const newSectionId = b.section_id === undefined ? cur.section_id : Number(b.section_id);
  if (b.section_id !== undefined && newSectionId !== cur.section_id) {
    const curSection = one<Pick<SectionRow, 'version_id'>>('SELECT version_id FROM sections WHERE id = ?', cur.section_id);
    const newSection = one<Pick<SectionRow, 'version_id'>>('SELECT version_id FROM sections WHERE id = ?', newSectionId);
    if (!newSection) { res.status(400).json({ error: 'target section does not exist' }); return; }
    if (newSection.version_id !== curSection?.version_id) {
      res.status(400).json({ error: 'section_id belongs to a different resume version; items cannot move across versions' });
      return;
    }
  }
  // when moving to a different section, drop it at the end unless told otherwise
  let sortOrder = b.sort_order ?? cur.sort_order;
  if (newSectionId !== cur.section_id && b.sort_order === undefined) {
    sortOrder = one<{ n: number }>('SELECT COALESCE(MAX(sort_order)+1,0) AS n FROM section_items WHERE section_id=?', newSectionId)?.n ?? 0;
  }
  run('UPDATE section_items SET section_id=?, bullet_id=?, override_text=?, sort_order=? WHERE id=?',
    newSectionId,
    b.bullet_id === undefined ? cur.bullet_id : b.bullet_id,
    b.override_text === undefined ? cur.override_text : b.override_text,
    sortOrder, iid);
  // newSectionId was either validated above or is the item's existing FK-backed section
  const section = one<Pick<SectionRow, 'version_id'>>('SELECT version_id FROM sections WHERE id = ?', newSectionId)!;
  touchVersion(section.version_id);
  res.json(getFullVersion(section.version_id));
});

r.delete('/items/:iid', (req: Request, res: Response) => {
  const cur = one<Pick<SectionItemRow, 'section_id'>>('SELECT section_id FROM section_items WHERE id = ?', Number(req.params.iid));
  run('DELETE FROM section_items WHERE id = ?', Number(req.params.iid));
  if (!cur) { res.json({ ok: true }); return; }
  // the item existed, so its FK-backed section does too
  const section = one<Pick<SectionRow, 'version_id'>>('SELECT version_id FROM sections WHERE id = ?', cur.section_id)!;
  touchVersion(section.version_id);
  res.json(getFullVersion(section.version_id));
});

r.put('/sections/:sid/items/order', (req: Request, res: Response) => {
  const sid = Number(req.params.sid);
  const ids: number[] = req.body?.ids ?? [];
  db.transaction(() => ids.forEach((iid, i) => run('UPDATE section_items SET sort_order=? WHERE id=? AND section_id=?', i, iid, sid)))();
  const section = one<Pick<SectionRow, 'version_id'>>('SELECT version_id FROM sections WHERE id = ?', sid);
  if (section) touchVersion(section.version_id);
  res.json(section ? getFullVersion(section.version_id) : { ok: true });
});

export default r;
