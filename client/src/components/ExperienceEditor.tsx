import { useState } from 'react';
import { api } from '../api';
import Modal from './Modal';
import { KINDS, type Experience } from '../types';

interface Props {
  experience?: Experience;
  onClose: () => void;
  onSaved: () => void;
}

export default function ExperienceEditor({ experience, onClose, onSaved }: Props) {
  const [org, setOrg] = useState(experience?.org ?? '');
  const [title, setTitle] = useState(experience?.title ?? '');
  const [location, setLocation] = useState(experience?.location ?? '');
  const [kind, setKind] = useState(experience?.kind ?? 'work');
  const [start, setStart] = useState(experience?.start_date ?? '');
  const [end, setEnd] = useState(experience?.end_date ?? '');
  const [current, setCurrent] = useState(experience?.is_current ?? false);
  const [summary, setSummary] = useState(experience?.summary ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    org !== (experience?.org ?? '') ||
    title !== (experience?.title ?? '') ||
    location !== (experience?.location ?? '') ||
    kind !== (experience?.kind ?? 'work') ||
    start !== (experience?.start_date ?? '') ||
    end !== (experience?.end_date ?? '') ||
    current !== (experience?.is_current ?? false) ||
    summary !== (experience?.summary ?? '');

  async function save() {
    if (!org.trim() || !title.trim()) {
      setError('Organization and title are required.');
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      org,
      title,
      location,
      kind,
      start_date: start || null,
      end_date: current ? null : end || null,
      is_current: current,
      summary,
    };
    try {
      if (experience) await api.experiences.update(experience.id, payload);
      else await api.experiences.create(payload);
      onSaved();
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title={experience ? 'Edit experience' : 'Add experience'}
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
      <div className="field-row">
        <div className="field">
          <label>Organization</label>
          <input type="text" value={org} onChange={(e) => setOrg(e.target.value)} autoFocus />
        </div>
        <div className="field">
          <label>Title</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label>Location</label>
          <input type="text" value={location ?? ''} onChange={(e) => setLocation(e.target.value)} />
        </div>
        <div className="field">
          <label>Type</label>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label>Start (YYYY-MM)</label>
          <input type="text" placeholder="2021-03" value={start ?? ''} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="field">
          <label>End (YYYY-MM)</label>
          <input
            type="text"
            placeholder="2023-08"
            value={end ?? ''}
            onChange={(e) => setEnd(e.target.value)}
            disabled={current}
          />
        </div>
      </div>
      <div className="field">
        <label className="checkbox">
          <input type="checkbox" checked={current} onChange={(e) => setCurrent(e.target.checked)} /> Current role
        </label>
      </div>
      <div className="field">
        <label>Summary (optional)</label>
        <textarea value={summary ?? ''} onChange={(e) => setSummary(e.target.value)} />
      </div>
    </Modal>
  );
}
