import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Profile } from '../types';

const FIELDS: { key: keyof Profile; label: string; placeholder?: string }[] = [
  { key: 'full_name', label: 'Full name', placeholder: 'Alex Doe' },
  { key: 'headline', label: 'Headline / target title', placeholder: 'Staff Software Engineer' },
  { key: 'email', label: 'Email', placeholder: 'you@example.com' },
  { key: 'phone', label: 'Phone' },
  { key: 'location', label: 'Location', placeholder: 'Remote (US)' },
  { key: 'website', label: 'Website' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'github', label: 'GitHub' },
];

export default function ProfilePage() {
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.profile.get().then(setP).catch((e) => setError(e.message));
  }, []);

  if (error && !p) return <div className="toast">{error}</div>;
  if (!p) return <div className="spinner">Loading…</div>;

  const set = (k: keyof Profile, v: string) => setP({ ...p, [k]: v });

  async function save() {
    setSaving(true);
    try {
      setP(await api.profile.update(p!));
      setSaved(true);
      setTimeout(() => setSaved(false), 1600);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Profile</h1>
          <div className="sub">Your name and contact details — these form the header of every exported resume.</div>
        </div>
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save'}
        </button>
      </div>
      <div className="card" style={{ padding: 24, maxWidth: 640 }}>
        {FIELDS.map((f, i) => (
          <div className="field" key={f.key}>
            <label>{f.label}</label>
            <input
              type="text"
              value={(p[f.key] as string) ?? ''}
              placeholder={f.placeholder}
              autoFocus={i === 0}
              onChange={(e) => set(f.key, e.target.value)}
            />
          </div>
        ))}
      </div>
      {error && <div className="toast">{error}</div>}
    </div>
  );
}
