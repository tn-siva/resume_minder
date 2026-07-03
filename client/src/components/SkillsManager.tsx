import { useMemo, useState } from 'react';
import { api } from '../api';
import Modal from './Modal';
import type { Skill } from '../types';

const DEFAULT_COLOR = '#64748b';

export function friendlySkillError(e: unknown, name: string): string {
  const msg = e instanceof Error ? e.message : String(e);
  return /UNIQUE constraint/i.test(msg) ? `A skill named "${name}" already exists.` : msg;
}

interface Props {
  skills: Skill[];
  onClose: () => void;
  onChanged: () => void;
}

interface EditState {
  id: number;
  name: string;
  category: string;
  color: string;
}

export default function SkillsManager({ skills, onClose, onChanged }: Props) {
  // add form
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // inline edit
  const [edit, setEdit] = useState<EditState | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [listError, setListError] = useState<string | null>(null);

  const categories = useMemo(
    () => [...new Set(skills.map((s) => s.category).filter((c): c is string => !!c))],
    [skills],
  );

  async function add() {
    const n = name.trim();
    if (!n) {
      setAddError('Name is required.');
      return;
    }
    setAdding(true);
    setAddError(null);
    try {
      await api.skills.create({ name: n, category: category.trim() || null, color });
      setName('');
      setCategory('');
      onChanged();
    } catch (e) {
      console.error(e);
      setAddError(friendlySkillError(e, n));
    } finally {
      setAdding(false);
    }
  }

  async function saveEdit() {
    if (!edit) return;
    const n = edit.name.trim();
    if (!n) {
      setEditError('Name is required.');
      return;
    }
    setSavingEdit(true);
    setEditError(null);
    try {
      await api.skills.update(edit.id, { name: n, category: edit.category.trim() || null, color: edit.color });
      setEdit(null);
      onChanged();
    } catch (e) {
      console.error(e);
      setEditError(friendlySkillError(e, n));
    } finally {
      setSavingEdit(false);
    }
  }

  async function remove(s: Skill) {
    const n = s.bullet_count ?? 0;
    const msg =
      n > 0
        ? `Delete "${s.name}"? It's tagged on ${n} bullet${n === 1 ? '' : 's'} — those tags will be removed.`
        : `Delete "${s.name}"?`;
    if (!window.confirm(msg)) return;
    setListError(null);
    try {
      await api.skills.remove(s.id);
      if (edit?.id === s.id) setEdit(null);
      onChanged();
    } catch (e) {
      console.error(e);
      setListError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal title="Manage skills" onClose={onClose}>
      <datalist id="skill-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <div className="field-row" style={{ alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: 2 }}>
          <label>New skill</label>
          <input
            type="text"
            value={name}
            placeholder="Skill name"
            autoFocus
            onChange={(e) => {
              setName(e.target.value);
              setAddError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
            }}
          />
        </div>
        <div className="field">
          <label>Category</label>
          <input
            type="text"
            list="skill-categories"
            value={category}
            placeholder="e.g. Technical"
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>
        <div className="field" style={{ flex: '0 0 auto' }}>
          <label>Color</label>
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </div>
        <div className="field" style={{ flex: '0 0 auto' }}>
          <button className="btn btn-primary" onClick={add} disabled={adding}>
            {adding ? 'Adding…' : 'Add'}
          </button>
        </div>
      </div>
      {addError && <div className="inline-error">{addError}</div>}
      {listError && <div className="inline-error">{listError}</div>}

      <div className="skillmgr-list">
        {skills.map((s) =>
          edit?.id === s.id ? (
            <div key={s.id} className="skillmgr-row">
              <input
                type="color"
                value={edit.color}
                onChange={(e) => setEdit({ ...edit, color: e.target.value })}
              />
              <input
                type="text"
                style={{ flex: 2 }}
                value={edit.name}
                autoFocus
                onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveEdit();
                }}
              />
              <input
                type="text"
                style={{ flex: 1 }}
                list="skill-categories"
                value={edit.category}
                placeholder="Category"
                onChange={(e) => setEdit({ ...edit, category: e.target.value })}
              />
              <div className="skillmgr-actions">
                <button className="btn btn-sm btn-primary" onClick={saveEdit} disabled={savingEdit}>
                  {savingEdit ? 'Saving…' : 'Save'}
                </button>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setEdit(null);
                    setEditError(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div key={s.id} className="skillmgr-row">
              <span className="swatch" style={{ background: s.color ?? DEFAULT_COLOR }} />
              <span className="name">{s.name}</span>
              {s.category && <span className="cat">{s.category}</span>}
              <span className="count-note" style={{ marginLeft: 'auto' }}>
                {s.bullet_count ?? 0} bullet{(s.bullet_count ?? 0) === 1 ? '' : 's'}
              </span>
              <div className="skillmgr-actions">
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setEdit({ id: s.id, name: s.name, category: s.category ?? '', color: s.color ?? DEFAULT_COLOR });
                    setEditError(null);
                  }}
                >
                  Edit
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => remove(s)}>
                  🗑
                </button>
              </div>
            </div>
          ),
        )}
        {skills.length === 0 && <div className="empty">No skills yet — add one above.</div>}
      </div>
      {editError && <div className="inline-error">{editError}</div>}
    </Modal>
  );
}
