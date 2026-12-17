'use client';
import { useState } from 'react';
import { api } from './useApi';

/** Admin-only: create an invitation link for a new account (Admin or View only). */
export default function InviteForm({ onDone }: { onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [made, setMade] = useState<{ email: string; role: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(''); setBusy(true);
    const form = e.currentTarget; const f = new FormData(form);
    try {
      const r = await api<{ link: string }>('/api/settings/users', { action: 'invite', name: f.get('name'), email: f.get('email'), role: f.get('role') });
      setMade({ email: String(f.get('email')), role: String(f.get('role')), link: r.link }); form.reset(); onDone?.();
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }
  if (made) return (
    <div className="iv-done">
      <div className="notice ok">Invitation created for <b>{made.email}</b> as <b>{made.role === 'admin' ? 'Admin' : 'View only'}</b>. Send them this link; it works once and expires in 7 days. They choose their own password.</div>
      <code className="iv-link">{made.link}</code>
      <div className="iv-actions">
        <button className="btn" type="button" onClick={() => { navigator.clipboard.writeText(made.link); setCopied(true); }}>{copied ? 'Copied' : 'Copy link'}</button>
        <button className="btn ghost" type="button" onClick={() => { setMade(null); setCopied(false); }}>Create another</button>
      </div>
    </div>
  );
  return (
    <form className="iv-form" onSubmit={submit}>
      {err && <div className="notice err">{err}</div>}
      <label>Name<input name="name" placeholder="e.g. Joel Prince" /></label>
      <label>Email<input name="email" type="email" required placeholder="name@chapteroneacademy.com" /></label>
      <label>Access
        <select name="role" defaultValue="member">
          <option value="member">View only: can see everything, cannot change anything</option>
          <option value="admin">Admin: can change data, settings and accounts</option>
        </select>
      </label>
      <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create invitation link'}</button>
    </form>
  );
}
