import { useState } from 'react';
import { api } from '../api';
import Modal from './Modal';
import SkillChip from './SkillChip';
import { friendlySkillError } from './SkillsManager';
import type { Bullet, Experience, Skill } from '../types';

const DEFAULT_SKILL_COLOR = '#64748b';

interface Props {
  bullet?: Bullet;
  experiences: Experience[];
  skills: Skill[];
  defaultExperienceId?: number;
  onClose: () => void;
  onSaved: () => void;
  onSkillCreated?: () => void;
}

export default function BulletEditor({
  bullet,
  experiences,
  skills,
  defaultExperienceId,
  onClose,
  onSaved,
  onSkillCreated,
}: Props) {
  const [text, setText] = useState(bullet?.text ?? '');
  const [metric, setMetric] = useState(bullet?.metric ?? '');
  const [experienceId, setExperienceId] = useState<number>(
    bullet?.experience_id ?? defaultExperienceId ?? experiences[0]?.id ?? 0,
  );
  const [allSkills, setAllSkills] = useState<Skill[]>(skills);
  const [selected, setSelected] = useState<number[]>(bullet?.skills.map((s) => s.id) ?? []);
  const [favorite, setFavorite] = useState(bullet?.is_favorite ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialSkillIds = bullet?.skills.map((s) => s.id) ?? [];
  const dirty =
    text !== (bullet?.text ?? '') ||
    metric !== (bullet?.metric ?? '') ||
    favorite !== (bullet?.is_favorite ?? false) ||
    selected.length !== initialSkillIds.length ||
    selected.some((id) => !initialSkillIds.includes(id));

  function toggle(id: number) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function createSkill() {
    const name = window.prompt('New skill name')?.trim();
    if (!name) return;
    const existing = allSkills.find((s) => s.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      setSelected((sel) => (sel.includes(existing.id) ? sel : [...sel, existing.id]));
      return;
    }
    try {
      const s = await api.skills.create({ name, color: DEFAULT_SKILL_COLOR });
      setAllSkills((list) => [...list, s]);
      setSelected((sel) => [...sel, s.id]);
      setError(null);
      onSkillCreated?.();
    } catch (e) {
      console.error(e);
      setError(friendlySkillError(e, name));
    }
  }

  async function save() {
    if (!text.trim()) {
      setError('Bullet text is required.');
      return;
    }
    if (!experienceId) {
      setError('Select an experience.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (bullet) {
        await api.bullets.update(bullet.id, { text, metric: metric || null, is_favorite: favorite, skillIds: selected });
      } else {
        await api.bullets.create({ experience_id: experienceId, text, metric: metric || null, skillIds: selected });
      }
      onSaved();
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title={bullet ? 'Edit bullet' : 'Add bullet'}
      onClose={onClose}
      confirmDiscard={dirty}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      {error && <div style={{ color: 'var(--danger)', marginBottom: 12 }}>{error}</div>}
      <div className="field">
        <label>Achievement / bullet</label>
        <textarea value={text} onChange={(e) => setText(e.target.value)} autoFocus placeholder="Led the migration of…" />
      </div>
      <div className="field-row">
        <div className="field" style={{ flex: 2 }}>
          <label>Experience</label>
          <select value={experienceId} onChange={(e) => setExperienceId(Number(e.target.value))} disabled={!!bullet}>
            {experiences.map((e) => (
              <option key={e.id} value={e.id}>
                {e.org} — {e.title}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Metric (optional)</label>
          <input type="text" value={metric ?? ''} onChange={(e) => setMetric(e.target.value)} placeholder="-60% latency" />
        </div>
      </div>
      <div className="field">
        <label>Skills</label>
        <div className="picker">
          {allSkills.map((s) => (
            <SkillChip key={s.id} skill={s} selected={selected.includes(s.id)} onClick={() => toggle(s.id)} />
          ))}
          <span className="chip muted clickable" onClick={createSkill}>
            + new skill
          </span>
        </div>
      </div>
      <div className="field">
        <label className="checkbox">
          <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} /> Mark as favorite
        </label>
      </div>
    </Modal>
  );
}
