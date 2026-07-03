import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, type BulletQuery } from '../api';
import SkillChip from '../components/SkillChip';
import BulletEditor from '../components/BulletEditor';
import ExperienceEditor from '../components/ExperienceEditor';
import SkillsManager from '../components/SkillsManager';
import type { Bullet, Experience, Skill } from '../types';

function fmtDates(e?: Experience): string {
  if (!e) return '';
  if (e.is_current) return `${e.start_date ?? ''} — Present`;
  return [e.start_date, e.end_date].filter(Boolean).join(' — ');
}

export default function Library() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [bullets, setBullets] = useState<Bullet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // filters
  const [q, setQ] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<number[]>([]);
  const [match, setMatch] = useState<'any' | 'all'>('any');
  const [favorite, setFavorite] = useState(false);
  const [sort, setSort] = useState<'experience' | 'recent' | 'alpha'>('experience');

  // editors
  const [bulletEditor, setBulletEditor] = useState<{ bullet?: Bullet; expId?: number } | null>(null);
  const [expEditor, setExpEditor] = useState<{ experience?: Experience } | null>(null);
  const [skillsManager, setSkillsManager] = useState(false);

  const loadMeta = useCallback(async () => {
    const [sk, ex] = await Promise.all([api.skills.list(), api.experiences.list()]);
    setSkills(sk);
    setExperiences(ex);
  }, []);

  const query: BulletQuery = useMemo(
    () => ({ q: q.trim() || undefined, skills: selectedSkills, match, favorite, sort }),
    [q, selectedSkills, match, favorite, sort],
  );

  const loadBullets = useCallback(async () => {
    setLoading(true);
    try {
      setBullets(await api.bullets.list(query));
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    loadMeta().catch((e) => setError(e.message));
  }, [loadMeta]);

  useEffect(() => {
    const t = setTimeout(loadBullets, 180); // debounce while typing
    return () => clearTimeout(t);
  }, [loadBullets]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadMeta(), loadBullets()]);
  }, [loadMeta, loadBullets]);

  // After skill CRUD: reload skills, drop filters pointing at deleted skills, refresh bullet chips.
  const handleSkillsChanged = useCallback(async () => {
    try {
      const sk = await api.skills.list();
      setSkills(sk);
      setSelectedSkills((sel) => sel.filter((id) => sk.some((s) => s.id === id)));
      await loadBullets();
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [loadBullets]);

  function toggleSkill(id: number) {
    setSelectedSkills((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function toggleFav(b: Bullet) {
    try {
      await api.bullets.update(b.id, { is_favorite: !b.is_favorite });
      loadBullets();
    } catch (e: any) {
      console.error(e);
      setError(e.message);
    }
  }

  async function removeBullet(b: Bullet) {
    const used = b.used_in_versions ?? 0;
    const msg = used > 0
      ? `Delete this bullet? It appears in ${used} resume version${used === 1 ? '' : 's'}; those lines will keep their current text.`
      : 'Delete this bullet?';
    if (!window.confirm(msg)) return;
    try {
      await api.bullets.remove(b.id);
      refreshAll();
    } catch (e: any) {
      console.error(e);
      setError(e.message);
    }
  }

  const expMap = useMemo(() => new Map(experiences.map((e) => [e.id, e])), [experiences]);

  const skillsByCat = useMemo(() => {
    const m = new Map<string, Skill[]>();
    for (const s of skills) {
      const c = s.category ?? 'Other';
      if (!m.has(c)) m.set(c, []);
      m.get(c)!.push(s);
    }
    return [...m.entries()];
  }, [skills]);

  // group bullets by experience for the "by experience" sort
  const groups = useMemo(() => {
    const out: { expId: number; bullets: Bullet[] }[] = [];
    for (const b of bullets) {
      const last = out[out.length - 1];
      if (last && last.expId === b.experience_id) last.bullets.push(b);
      else out.push({ expId: b.experience_id, bullets: [b] });
    }
    return out;
  }, [bullets]);

  function BulletRow({ b, showExp }: { b: Bullet; showExp: boolean }) {
    return (
      <div className="card bullet-card">
        <button className={'star' + (b.is_favorite ? ' on' : '')} title="Favorite" onClick={() => toggleFav(b)}>
          {b.is_favorite ? '★' : '☆'}
        </button>
        <div className="bullet-main">
          <div className="bullet-text">{b.text}</div>
          <div className="bullet-meta">
            {b.metric && <span className="metric">{b.metric}</span>}
            {showExp && b.experience && (
              <span className="bullet-exp">
                {b.experience.org} · {b.experience.title}
              </span>
            )}
            {b.skills.map((s) => (
              <SkillChip key={s.id} skill={s} />
            ))}
          </div>
        </div>
        <div className="bullet-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => setBulletEditor({ bullet: b })}>
            Edit
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => removeBullet(b)}>
            🗑
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Experience Library</h1>
          <div className="sub">Your reusable, skill-tagged achievement bullets.</div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" onClick={() => setExpEditor({})}>
            + Experience
          </button>
          <button className="btn btn-primary" onClick={() => setBulletEditor({})} disabled={!experiences.length}>
            + Bullet
          </button>
        </div>
      </div>

      <div className="library">
        <aside className="card sidebar">
          <div className="sidebar-head">
            <h3>Filter by skill</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => setSkillsManager(true)}>
              Manage
            </button>
          </div>
          {selectedSkills.length > 0 && (
            <button className="btn btn-ghost btn-sm" style={{ marginBottom: 10 }} onClick={() => setSelectedSkills([])}>
              Clear ({selectedSkills.length})
            </button>
          )}
          {skillsByCat.map(([cat, list]) => (
            <div key={cat}>
              <div className="skill-cat">{cat}</div>
              <div className="skill-filter">
                {list.map((s) => (
                  <SkillChip
                    key={s.id}
                    skill={s}
                    showCount
                    selected={selectedSkills.includes(s.id)}
                    onClick={() => toggleSkill(s.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </aside>

        <section>
          <div className="toolbar">
            <input
              className="search"
              type="text"
              placeholder="Search bullets…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {selectedSkills.length > 1 && (
              <div className="segmented" title="When multiple skills are selected">
                <button className={match === 'any' ? 'on' : ''} onClick={() => setMatch('any')}>
                  Any
                </button>
                <button className={match === 'all' ? 'on' : ''} onClick={() => setMatch('all')}>
                  All
                </button>
              </div>
            )}
            <button
              className={'btn btn-sm' + (favorite ? ' btn-primary' : '')}
              onClick={() => setFavorite((f) => !f)}
            >
              ★ Favorites
            </button>
            <select style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value as any)}>
              <option value="experience">By experience</option>
              <option value="recent">Recently updated</option>
              <option value="alpha">Alphabetical</option>
            </select>
          </div>

          <div className="count-note" style={{ marginBottom: 12 }}>
            {loading ? 'Loading…' : `${bullets.length} bullet${bullets.length === 1 ? '' : 's'}`}
          </div>

          {!loading && bullets.length === 0 && (
            <div className="empty">
              No bullets match. {experiences.length === 0 && 'Add an experience first, then add bullets to it.'}
            </div>
          )}

          {sort === 'experience' ? (
            groups.map((g) => {
              const exp = expMap.get(g.expId);
              return (
                <div key={g.expId}>
                  <div className="experience-head">
                    <div>
                      <span className="org">{exp?.org ?? g.bullets[0].experience?.org}</span>{' '}
                      <span className="title">· {exp?.title ?? g.bullets[0].experience?.title}</span>
                      {exp && <span className="dates"> &nbsp; {fmtDates(exp)}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => setBulletEditor({ expId: g.expId })}>
                        + Bullet
                      </button>
                      {exp && (
                        <button className="btn btn-ghost btn-sm" onClick={() => setExpEditor({ experience: exp })}>
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="bullet-list">
                    {g.bullets.map((b) => (
                      <BulletRow key={b.id} b={b} showExp={false} />
                    ))}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bullet-list">
              {bullets.map((b) => (
                <BulletRow key={b.id} b={b} showExp />
              ))}
            </div>
          )}
        </section>
      </div>

      {bulletEditor && (
        <BulletEditor
          bullet={bulletEditor.bullet}
          defaultExperienceId={bulletEditor.expId}
          experiences={experiences}
          skills={skills}
          onSkillCreated={() => loadMeta().catch(console.error)}
          onClose={() => setBulletEditor(null)}
          onSaved={() => {
            setBulletEditor(null);
            refreshAll();
          }}
        />
      )}
      {skillsManager && (
        <SkillsManager skills={skills} onClose={() => setSkillsManager(false)} onChanged={handleSkillsChanged} />
      )}
      {expEditor && (
        <ExperienceEditor
          experience={expEditor.experience}
          onClose={() => setExpEditor(null)}
          onSaved={() => {
            setExpEditor(null);
            refreshAll();
          }}
        />
      )}

      {error && <div className="toast">{error}</div>}
    </div>
  );
}
