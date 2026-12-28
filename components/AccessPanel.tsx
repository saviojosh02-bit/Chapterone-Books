'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './useApi';
import { WS_KEYS, type Level, type Perms } from '@/lib/access';

export type AccessRow = { email: string; name: string; is_admin: boolean; perms: Perms; active: boolean; last_login_at: string | null };
const WS_NAME: Record<string, string> = { finance: 'Finance', insights: 'Insights', people: 'People', projects: 'Projects' };

/** Settings → Who can sign in: the Google whitelist and what each person can open. Admin only. */
export default function AccessPanel({ rows, me }: { rows: AccessRow[]; me: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  async function act(body: Record<string, unknown>, ok: string) {
    setMsg(null);
    try { await api('/api/settings/access', body); setMsg({ t: 'ok', m: ok }); router.refresh(); return true; }
    catch (e) { setMsg({ t: 'err', m: (e as Error).message }); return false; }
  }
  const [n, setN] = useState<{ email: string; name: string; is_admin: boolean; perms: Perms }>({ email: '', name: '', is_admin: false, perms: {} });
  return (
    <div className="card" id="users" style={{ marginBottom: 16 }}>
      <h2 style={{ marginBottom: 4 }}>Who can sign in</h2>
      <p className="muted small" style={{ marginTop: 0 }}>Only these emails can sign in with Google. Anyone else is turned away. Admin opens the whole site and can change everything. Otherwise pick a level for each workspace: No access hides it, View can look but not change, Edit can also make changes there. Imports, payroll set-up and settings stay with admins.</p>
      {msg && <div className={`notice ${msg.t}`}>{msg.m}</div>}
      <table className="small">
        <thead><tr><th>Name</th><th>Email</th><th>Admin</th>{WS_KEYS.map((k) => <th key={k}>{WS_NAME[k]}</th>)}<th>Status</th><th></th></tr></thead>
        <tbody>
          {rows.map((r) => <Row key={r.email + JSON.stringify(r.perms) + r.is_admin + r.name} r={r} self={r.email === me.toLowerCase()} act={act} />)}
        </tbody>
      </table>
      <h3 style={{ margin: '18px 0 8px' }}>Add an email</h3>
      <form className="row" style={{ flexWrap: 'wrap', gap: 8 }} onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'add', ...n }, 'Added. They can now sign in with Google.')) setN({ email: '', name: '', is_admin: false, perms: {} }); }}>
        <input value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} placeholder="Name" aria-label="Name" />
        <input type="email" required value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} placeholder="Google email" aria-label="Google email" />
        <label className="small"><input type="checkbox" checked={n.is_admin} onChange={(e) => setN({ ...n, is_admin: e.target.checked })} /> Admin</label>
        {!n.is_admin && WS_KEYS.map((k) => <LevelSelect key={k} label={WS_NAME[k]} v={n.perms[k]} on={(v) => setN({ ...n, perms: { ...n.perms, [k]: v } })} />)}
        <button className="btn sm">Add</button>
      </form>
    </div>
  );
}

function LevelSelect({ v, on, label, off }: { v?: Level; on: (v: Level) => void; label: string; off?: boolean }) {
  return (
    <select aria-label={label} value={v ?? 'none'} disabled={off} onChange={(e) => on(e.target.value as Level)}>
      <option value="none">No access</option><option value="view">View</option><option value="edit">Edit</option>
    </select>
  );
}

function Row({ r, self, act }: { r: AccessRow; self: boolean; act: (b: Record<string, unknown>, ok: string) => Promise<boolean> }) {
  const [d, setD] = useState({ name: r.name, is_admin: r.is_admin, perms: r.perms });
  const dirty = d.name !== r.name || d.is_admin !== r.is_admin || JSON.stringify(d.perms) !== JSON.stringify(r.perms);
  return (
    <tr>
      <td><input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} aria-label={`Name for ${r.email}`} />{self && <span className="pill" style={{ marginLeft: 6 }}>You</span>}</td>
      <td>{r.email}</td>
      <td><input type="checkbox" checked={d.is_admin} disabled={self} aria-label={`Admin: ${r.email}`} onChange={(e) => setD({ ...d, is_admin: e.target.checked })} /></td>
      {WS_KEYS.map((k) => <td key={k}><LevelSelect label={`${WS_NAME[k]} for ${r.email}`} v={d.is_admin ? 'edit' : d.perms[k]} off={d.is_admin} on={(v) => setD({ ...d, perms: { ...d.perms, [k]: v } })} /></td>)}
      <td><span className={`pill ${r.active ? 'ok' : 'warn'}`}>{r.active ? 'Active' : 'Switched off'}</span>{r.last_login_at && <div className="muted small">Last in {new Date(r.last_login_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>}</td>
      <td style={{ whiteSpace: 'nowrap' }}>
        {dirty && <button className="btn sm" onClick={() => act({ action: 'save', email: r.email, ...d }, 'Saved.')}>Save</button>}{' '}
        {!self && <button className="btn ghost sm" onClick={() => act({ action: 'toggle', email: r.email }, r.active ? 'Switched off.' : 'Switched on.')}>{r.active ? 'Switch off' : 'Switch on'}</button>}{' '}
        {!self && <button className="btn danger sm" onClick={() => { if (confirm(`Remove ${r.email} from the list?`)) act({ action: 'remove', email: r.email }, 'Removed.'); }}>Remove</button>}
      </td>
    </tr>
  );
}
