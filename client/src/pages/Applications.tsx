import { useEffect, useState } from 'react';
import { api } from '../api';
import Modal from '../components/Modal';
import { APPLICATION_STATUSES, type Application, type ResumeVersion } from '../types';

export default function Applications() {
  const [apps, setApps] = useState<Application[]>([]);
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [a, v] = await Promise.all([api.applications.list(), api.versions.list()]);
      setApps(a);
      setVersions(v);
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

  async function setStatus(a: Application, status: string) {
    const prevStatus = a.status;
    setApps((prev) => prev.map((x) => (x.id === a.id ? { ...x, status } : x)));
    try {
      await api.applications.update(a.id, { status });
      setError(null);
    } catch (e: any) {
      console.error(e);
      setApps((prev) => prev.map((x) => (x.id === a.id ? { ...x, status: prevStatus } : x)));
      setError(e.message);
    }
  }
  async function remove(a: Application) {
    if (!window.confirm(`Delete application to ${a.company}?`)) return;
    try {
      await api.applications.remove(a.id);
      load();
    } catch (e: any) {
      console.error(e);
      setError(e.message);
    }
  }

  const counts = APPLICATION_STATUSES.map((s) => ({ status: s, n: apps.filter((a) => a.status === s).length })).filter(
    (c) => c.n > 0,
  );

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Applications</h1>
          <div className="sub">Track where you applied and which resume version you used.</div>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          + Log application
        </button>
      </div>

      {counts.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
          <span className="status-pill" style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}>
            {apps.length} total
          </span>
          {counts.map((c) => (
            <span key={c.status} className={`status-pill status-${c.status}`}>
              {c.n} {c.status}
            </span>
          ))}
        </div>
      )}

      {loading && <div className="spinner">Loading…</div>}
      {!loading && apps.length === 0 && <div className="empty">No applications logged yet.</div>}

      {apps.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Role</th>
              <th>Status</th>
              <th>Version used</th>
              <th>Applied</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {apps.map((a) => (
              <tr key={a.id}>
                <td>
                  <strong>{a.company}</strong>
                  {a.job_url && (
                    <>
                      {' '}
                      <a href={a.job_url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                        ↗
                      </a>
                    </>
                  )}
                </td>
                <td>{a.role}</td>
                <td>
                  <select
                    className={`status-pill status-${a.status}`}
                    style={{ width: 'auto', border: 'none', padding: '3px 9px', cursor: 'pointer' }}
                    value={a.status}
                    onChange={(e) => setStatus(a, e.target.value)}
                  >
                    {APPLICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td style={{ color: a.version_name ? 'var(--ink)' : 'var(--ink-faint)' }}>{a.version_name ?? '—'}</td>
                <td style={{ color: 'var(--ink-soft)' }}>{a.applied_at ?? '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => remove(a)}>
                    🗑
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {creating && (
        <AppEditor
          versions={versions}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            load();
          }}
        />
      )}
      {error && <div className="toast">{error}</div>}
    </div>
  );
}

function AppEditor({ versions, onClose, onSaved }: { versions: ResumeVersion[]; onClose: () => void; onSaved: () => void }) {
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('applied');
  const [versionId, setVersionId] = useState<number | ''>('');
  const [appliedAt, setAppliedAt] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    company !== '' || role !== '' || status !== 'applied' || versionId !== '' || appliedAt !== '' || url !== '' || notes !== '';

  async function save() {
    if (!company.trim() || !role.trim()) {
      setError('Company and role are required.');
      return;
    }
    setSaving(true);
    try {
      await api.applications.create({
        company,
        role,
        status,
        version_id: versionId === '' ? null : Number(versionId),
        applied_at: appliedAt || null,
        job_url: url || null,
        notes: notes || null,
      });
      onSaved();
    } catch (e: any) {
      setError(e.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Log application"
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
          <label>Company</label>
          <input type="text" value={company} onChange={(e) => setCompany(e.target.value)} autoFocus />
        </div>
        <div className="field">
          <label>Role</label>
          <input type="text" value={role} onChange={(e) => setRole(e.target.value)} />
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Resume version used</label>
          <select value={versionId} onChange={(e) => setVersionId(e.target.value === '' ? '' : Number(e.target.value))}>
            <option value="">— none —</option>
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label>Applied on (YYYY-MM-DD)</label>
          <input type="text" placeholder="2026-06-18" value={appliedAt} onChange={(e) => setAppliedAt(e.target.value)} />
        </div>
        <div className="field">
          <label>Job posting URL</label>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label>Notes</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    </Modal>
  );
}
