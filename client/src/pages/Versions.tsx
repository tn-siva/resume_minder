import { useEffect, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import Modal from '../components/Modal';
import type { ResumeVersion } from '../types';

export default function Versions() {
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const nav = useNavigate();

  async function load() {
    setLoading(true);
    try {
      setVersions(await api.versions.list());
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function duplicate(id: number, e: MouseEvent) {
    e.stopPropagation();
    try {
      const v = await api.versions.duplicate(id);
      await load();
      nav(`/versions/${v.id}`);
    } catch (err: any) {
      console.error(err);
      setError(err.message);
    }
  }
  async function remove(id: number, e: MouseEvent) {
    e.stopPropagation();
    if (!window.confirm('Delete this version?')) return;
    try {
      await api.versions.remove(id);
      load();
    } catch (err: any) {
      console.error(err);
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Resume Versions</h1>
          <div className="sub">Tailored resumes assembled from your library.</div>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          + New version
        </button>
      </div>

      {loading && <div className="spinner">Loading…</div>}
      {!loading && versions.length === 0 && <div className="empty">No versions yet. Create your first one.</div>}

      <div className="grid">
        {versions.map((v) => (
          <div key={v.id} className="card version-card" onClick={() => nav(`/versions/${v.id}`)}>
            <div>
              <h3>{v.name}</h3>
              <div className="sub" style={{ color: 'var(--ink-soft)', marginTop: 2 }}>
                {[v.target_role, v.target_company].filter(Boolean).join(' · ') || '—'}
              </div>
            </div>
            <div className="stat-row">
              <span>{v.section_count ?? 0} sections</span>
              <span>{v.item_count ?? 0} items</span>
              <span>{v.application_count ?? 0} applications</span>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
              <button className="btn btn-sm" onClick={(e) => duplicate(v.id, e)}>
                Duplicate
              </button>
              <button className="btn btn-sm btn-danger" onClick={(e) => remove(v.id, e)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {creating && (
        <CreateVersion
          onClose={() => setCreating(false)}
          onCreated={(v) => {
            setCreating(false);
            nav(`/versions/${v.id}`);
          }}
        />
      )}
      {error && <div className="toast">{error}</div>}
    </div>
  );
}

function CreateVersion({ onClose, onCreated }: { onClose: () => void; onCreated: (v: ResumeVersion) => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = name !== '' || role !== '' || company !== '' || notes !== '';

  async function save() {
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    setSaving(true);
    try {
      const v = await api.versions.create({ name, target_role: role || null, target_company: company || null, notes: notes || null });
      onCreated(v);
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title="New resume version"
      onClose={onClose}
      confirmDiscard={dirty}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Creating…' : 'Create'}
          </button>
        </>
      }
    >
      {error && <div style={{ color: 'var(--danger)', marginBottom: 12 }}>{error}</div>}
      <div className="field">
        <label>Version name</label>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Platform / Backend Roles" />
      </div>
      <div className="field-row">
        <div className="field">
          <label>Target role</label>
          <input type="text" value={role} onChange={(e) => setRole(e.target.value)} />
        </div>
        <div className="field">
          <label>Target company</label>
          <input type="text" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label>Notes</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    </Modal>
  );
}
