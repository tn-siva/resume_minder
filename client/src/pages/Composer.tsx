import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, type BulletQuery } from '../api';
import SkillChip from '../components/SkillChip';
import type { Bullet, ResumeVersion, Section, SectionItem, Skill } from '../types';

const SECTION_TYPES: { type: string; title: string }[] = [
  { type: 'summary', title: 'Summary' },
  { type: 'experience', title: 'Experience' },
  { type: 'skills', title: 'Skills' },
  { type: 'projects', title: 'Projects' },
  { type: 'education', title: 'Education' },
  { type: 'custom', title: 'Custom section' },
];

type Drag =
  | { kind: 'section'; id: number }
  | { kind: 'item'; id: number; fromSectionId: number }
  | { kind: 'bullet'; id: number };

function EditableText({
  value,
  onSave,
  placeholder,
  multiline,
  className,
}: {
  value: string;
  onSave: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  if (!editing) {
    return (
      <span
        className={(className ?? '') + (!value ? ' placeholder' : '')}
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
      >
        {value || placeholder || '—'}
      </span>
    );
  }
  const commit = () => {
    setEditing(false);
    if (draft !== value) onSave(draft);
  };
  const cancel = () => {
    setDraft(value);
    setEditing(false);
  };
  const shared = {
    autoFocus: true,
    value: draft,
    onChange: (e: any) => setDraft(e.target.value),
    onBlur: commit,
    onClick: (e: any) => e.stopPropagation(),
    style: { width: '100%' },
  };
  return multiline ? (
    <textarea
      {...shared}
      rows={2}
      onKeyDown={(e: any) => {
        if (e.key === 'Escape') cancel();
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) commit();
      }}
    />
  ) : (
    <input
      type="text"
      {...shared}
      onKeyDown={(e: any) => {
        if (e.key === 'Escape') cancel();
        if (e.key === 'Enter') commit();
      }}
    />
  );
}

export default function Composer() {
  const { id } = useParams();
  const versionId = Number(id);
  const [v, setV] = useState<ResumeVersion | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [library, setLibrary] = useState<Bullet[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<number | null>(null);

  const [q, setQ] = useState('');
  const [selSkills, setSelSkills] = useState<number[]>([]);

  const drag = useRef<Drag | null>(null);
  const [dropHint, setDropHint] = useState<string | null>(null);

  const guard = async (p: Promise<ResumeVersion>) => {
    try {
      setV(await p);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const loadVersion = useCallback(async () => {
    try {
      setV(await api.versions.get(versionId));
    } catch (e: any) {
      setError(e.message);
    }
  }, [versionId]);

  useEffect(() => {
    loadVersion();
    api.skills.list().then(setSkills).catch(() => {});
  }, [loadVersion]);

  const libQuery: BulletQuery = useMemo(
    () => ({ q: q.trim() || undefined, skills: selSkills, match: 'any', sort: 'experience' }),
    [q, selSkills],
  );
  useEffect(() => {
    const t = setTimeout(() => {
      api.bullets.list(libQuery).then(setLibrary).catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [libQuery]);

  const sections = v?.sections ?? [];

  useEffect(() => {
    if (!sections.length) return;
    if (activeSectionId == null || !sections.find((s) => s.id === activeSectionId)) {
      setActiveSectionId(sections[0].id);
    }
  }, [sections, activeSectionId]);

  const usedBulletIds = useMemo(
    () => new Set(sections.flatMap((s) => s.items).map((i) => i.bullet_id).filter(Boolean) as number[]),
    [sections],
  );

  // mutations (each endpoint returns the full version)
  const updateVersion = (data: Partial<ResumeVersion>) => guard(api.versions.update(versionId, data));
  const addSection = (t: { type: string; title: string }) => guard(api.versions.addSection(versionId, t));
  const renameSection = (sid: number, title: string) => guard(api.versions.updateSection(sid, { title }));
  const retypeSection = (sid: number, type: string) => guard(api.versions.updateSection(sid, { type }));
  const deleteSection = (sid: number) => {
    if (window.confirm('Delete this section and its items?')) guard(api.versions.removeSection(sid));
  };
  const addBullet = (sid: number, bulletId: number) => guard(api.versions.addItem(sid, { bullet_id: bulletId }));
  const addFreeText = (sid: number) => guard(api.versions.addItem(sid, { override_text: '' }));
  const editItem = (iid: number, text: string) => guard(api.versions.updateItem(iid, { override_text: text }));
  const deleteItem = (iid: number) => guard(api.versions.removeItem(iid));

  function moveSection(sid: number, dir: -1 | 1) {
    const ids = sections.map((s) => s.id);
    const i = ids.indexOf(sid);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    guard(api.versions.reorderSections(versionId, ids));
  }
  function moveItem(section: Section, iid: number, dir: -1 | 1) {
    const ids = section.items.map((it) => it.id);
    const i = ids.indexOf(iid);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    guard(api.versions.reorderItems(section.id, ids));
  }

  function addToActive(bulletId: number) {
    const sid = activeSectionId ?? sections[0]?.id;
    if (!sid) {
      setError('Add a section first.');
      return;
    }
    addBullet(sid, bulletId);
  }

  // drag & drop
  function onItemDrop(target: SectionItem) {
    const d = drag.current;
    drag.current = null;
    setDropHint(null);
    if (!d) return;
    if (d.kind === 'bullet') {
      addBullet(target.section_id, d.id);
      return;
    }
    if (d.kind === 'item') {
      if (d.id === target.id) return;
      const section = sections.find((s) => s.id === target.section_id);
      if (!section) return;
      if (d.fromSectionId === target.section_id) {
        const ids = section.items.map((it) => it.id).filter((x) => x !== d.id);
        ids.splice(ids.indexOf(target.id), 0, d.id);
        guard(api.versions.reorderItems(section.id, ids));
      } else {
        guard(api.versions.updateItem(d.id, { section_id: target.section_id }));
      }
    }
  }
  function onSectionBodyDrop(sectionId: number) {
    const d = drag.current;
    drag.current = null;
    setDropHint(null);
    if (!d) return;
    if (d.kind === 'bullet') addBullet(sectionId, d.id);
    else if (d.kind === 'item' && d.fromSectionId !== sectionId)
      guard(api.versions.updateItem(d.id, { section_id: sectionId }));
  }
  function onSectionBarDrop(targetSectionId: number) {
    const d = drag.current;
    drag.current = null;
    setDropHint(null);
    if (!d || d.kind !== 'section' || d.id === targetSectionId) return;
    const ids = sections.map((s) => s.id).filter((x) => x !== d.id);
    ids.splice(ids.indexOf(targetSectionId), 0, d.id);
    guard(api.versions.reorderSections(versionId, ids));
  }

  if (error && !v) return <div className="toast">{error}</div>;
  if (!v) return <div className="spinner">Loading…</div>;

  if (showPreview) return <PreviewView v={v} onBack={() => setShowPreview(false)} />;

  const activeTitle = sections.find((s) => s.id === activeSectionId)?.title;

  return (
    <div>
      <Link to="/versions" className="btn btn-ghost btn-sm">
        ← All versions
      </Link>
      <div className="page-head" style={{ marginTop: 12 }}>
        <div>
          <h1>
            <EditableText className="editable" value={v.name} onSave={(t) => updateVersion({ name: t })} />
          </h1>
          <div className="sub" style={{ display: 'flex', gap: 6 }}>
            <EditableText
              className="editable"
              value={v.target_role ?? ''}
              placeholder="target role"
              onSave={(t) => updateVersion({ target_role: t })}
            />
            <span>·</span>
            <EditableText
              className="editable"
              value={v.target_company ?? ''}
              placeholder="target company"
              onSave={(t) => updateVersion({ target_company: t })}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            value=""
            onChange={(e) => {
              const t = SECTION_TYPES.find((x) => x.type === e.target.value);
              if (t) addSection(t);
            }}
            style={{ width: 'auto' }}
          >
            <option value="">+ Add section…</option>
            {SECTION_TYPES.map((t) => (
              <option key={t.type} value={t.type}>
                {t.title}
              </option>
            ))}
          </select>
          <select
            value={v.theme}
            onChange={(e) => updateVersion({ theme: e.target.value })}
            style={{ width: 'auto' }}
            title="PDF theme"
          >
            <option value="classic">Classic</option>
            <option value="modern">Modern</option>
          </select>
          <button className="btn" onClick={() => setShowPreview(true)}>
            Preview
          </button>
          <button
            className="btn btn-primary"
            onClick={() => window.open(`/api/versions/${versionId}/export.pdf`, '_blank')}
          >
            Export PDF
          </button>
        </div>
      </div>

      <div className="composer">
        <div className="composer-main">
          {sections.length === 0 && (
            <div className="empty">No sections yet. Use “+ Add section” above to start building.</div>
          )}
          {sections.map((s, idx) => (
            <div
              key={s.id}
              className={'card section-card' + (activeSectionId === s.id ? ' active' : '')}
              onClick={() => setActiveSectionId(s.id)}
            >
              <div
                className="section-bar"
                draggable
                onDragStart={() => {
                  drag.current = { kind: 'section', id: s.id };
                }}
                onDragEnd={() => {
                  drag.current = null;
                  setDropHint(null);
                }}
                onDragOver={(e) => {
                  if (drag.current?.kind === 'section') e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  onSectionBarDrop(s.id);
                }}
              >
                <span className="drag-handle" title="Drag to reorder section">
                  ⠿
                </span>
                <EditableText className="sec-title editable" value={s.title} onSave={(t) => renameSection(s.id, t)} />
                <select
                  className="type-badge"
                  value={s.type}
                  onChange={(e) => retypeSection(s.id, e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  title="Section type"
                >
                  {SECTION_TYPES.map((t) => (
                    <option key={t.type} value={t.type}>
                      {t.type}
                    </option>
                  ))}
                </select>
                <div className="section-actions" onClick={(e) => e.stopPropagation()}>
                  <button className="icon-btn" disabled={idx === 0} onClick={() => moveSection(s.id, -1)} title="Move up">
                    ↑
                  </button>
                  <button
                    className="icon-btn"
                    disabled={idx === sections.length - 1}
                    onClick={() => moveSection(s.id, 1)}
                    title="Move down"
                  >
                    ↓
                  </button>
                  <button className="icon-btn" onClick={() => deleteSection(s.id)} title="Delete section">
                    ✕
                  </button>
                </div>
              </div>

              {s.items.length === 0 ? (
                <div
                  className="section-items empty-drop"
                  onDragOver={(e) => {
                    if (drag.current && drag.current.kind !== 'section') e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    onSectionBodyDrop(s.id);
                  }}
                >
                  Drag bullets here, or click <strong>Add</strong> in the library →
                </div>
              ) : (
                <div
                  className="section-items"
                  onDragOver={(e) => {
                    if (drag.current && drag.current.kind !== 'section') e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    onSectionBodyDrop(s.id);
                  }}
                >
                  {s.items.map((it, i) => (
                    <div
                      key={it.id}
                      className={'item-row' + (dropHint === `item-${it.id}` ? ' dragover' : '')}
                      draggable
                      onDragStart={(e) => {
                        drag.current = { kind: 'item', id: it.id, fromSectionId: s.id };
                        e.stopPropagation();
                      }}
                      onDragEnd={() => {
                        drag.current = null;
                        setDropHint(null);
                      }}
                      onDragOver={(e) => {
                        if (drag.current && drag.current.kind !== 'section') {
                          e.preventDefault();
                          setDropHint(`item-${it.id}`);
                        }
                      }}
                      onDragLeave={() => setDropHint((h) => (h === `item-${it.id}` ? null : h))}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onItemDrop(it);
                      }}
                    >
                      <span className="drag-handle">⠿</span>
                      <div className="item-main">
                        <EditableText
                          className="editable"
                          multiline
                          value={it.text}
                          placeholder="(empty — click to write)"
                          onSave={(t) => editItem(it.id, t)}
                        />
                        {it.bullet?.skills?.length ? (
                          <div className="item-skills">
                            {it.bullet.skills.map((sk) => (
                              <SkillChip key={sk.id} skill={sk} />
                            ))}
                            {it.bullet.metric && <span className="metric">{it.bullet.metric}</span>}
                          </div>
                        ) : null}
                      </div>
                      <div className="item-actions">
                        <button className="icon-btn" disabled={i === 0} onClick={() => moveItem(s, it.id, -1)}>
                          ↑
                        </button>
                        <button
                          className="icon-btn"
                          disabled={i === s.items.length - 1}
                          onClick={() => moveItem(s, it.id, 1)}
                        >
                          ↓
                        </button>
                        <button className="icon-btn" onClick={() => deleteItem(it.id)} title="Remove">
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div style={{ padding: '2px 10px 10px' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => addFreeText(s.id)}>
                  + Custom line
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="card composer-side">
          <div className="lib-panel">
            <h3>
              Library{activeTitle ? <span className="count-note"> → “{activeTitle}”</span> : null}
            </h3>
            <input className="search" placeholder="Search bullets…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="lib-filter">
              {skills.map((sk) => (
                <SkillChip
                  key={sk.id}
                  skill={sk}
                  selected={selSkills.includes(sk.id)}
                  onClick={() =>
                    setSelSkills((s) => (s.includes(sk.id) ? s.filter((x) => x !== sk.id) : [...s, sk.id]))
                  }
                />
              ))}
            </div>
            <div className="lib-list">
              {library.map((b) => (
                <div
                  key={b.id}
                  className={'lib-bullet' + (usedBulletIds.has(b.id) ? ' used' : '')}
                  draggable
                  onDragStart={() => {
                    drag.current = { kind: 'bullet', id: b.id };
                  }}
                  onDragEnd={() => {
                    drag.current = null;
                  }}
                >
                  <div className="lib-text">{b.text}</div>
                  <div className="lib-foot">
                    <span className="bullet-exp">{b.experience?.org}</span>
                    <button className="btn btn-sm" onClick={() => addToActive(b.id)}>
                      {usedBulletIds.has(b.id) ? 'Add again' : 'Add'}
                    </button>
                  </div>
                </div>
              ))}
              {library.length === 0 && <div className="count-note">No bullets match.</div>}
            </div>
          </div>
        </aside>
      </div>

      {error && <div className="toast">{error}</div>}
    </div>
  );
}

function PreviewView({ v, onBack }: { v: ResumeVersion; onBack: () => void }) {
  const sections = v.sections ?? [];
  return (
    <div>
      <button className="btn btn-ghost btn-sm" onClick={onBack}>
        ← Back to editing
      </button>
      <div className="page-head" style={{ marginTop: 12 }}>
        <div>
          <h1>{v.name}</h1>
          <div className="sub">{[v.target_role, v.target_company].filter(Boolean).join(' · ') || 'No target set'}</div>
        </div>
        <button className="btn btn-primary" onClick={() => window.open(`/api/versions/${v.id}/export.pdf`, '_blank')}>
          Export PDF
        </button>
      </div>
      <div className="preview-doc">
        {sections.length === 0 ? (
          <div className="empty">Nothing to preview yet.</div>
        ) : (
          sections.map((s) => (
            <div key={s.id}>
              <h2>{s.title}</h2>
              {s.type === 'summary' ? (
                s.items.map((it) => <p key={it.id}>{it.text}</p>)
              ) : (
                <ul>
                  {s.items.map((it) => (
                    <li key={it.id}>
                      {it.text}
                      {it.bullet?.metric ? <em style={{ color: 'var(--ink-soft)' }}> — {it.bullet.metric}</em> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
