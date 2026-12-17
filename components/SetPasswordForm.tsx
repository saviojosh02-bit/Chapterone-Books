'use client';
import { useState } from 'react';
import AuthShell from '@/components/AuthShell';
import { api } from '@/components/useApi';

export default function SetPasswordForm({ title, eyebrow, endpoint, token, askName, email }:
  { title: string; eyebrow: string; endpoint: string; token: string; askName?: boolean; email?: string }) {
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('');
    const f = new FormData(e.currentTarget);
    if (f.get('password') !== f.get('confirm')) { setErr('Passwords do not match'); return; }
    setBusy(true);
    try {
      await api(endpoint, { token, password: f.get('password'), name: f.get('name') ?? undefined });
      window.location.href = '/workspaces';
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <AuthShell>
      <form onSubmit={submit}>
        <div><div className="eyebrow">{eyebrow}</div><h1 style={{ marginTop: 6 }}>{title}</h1>{email && <p className="muted">{email}</p>}</div>
        {err && <div className="notice err">{err}</div>}
        {askName && <div className="field"><label htmlFor="name">Your name</label><input id="name" name="name" required /></div>}
        <div className="field"><label htmlFor="password">New password (10+ characters)</label><input id="password" name="password" type="password" minLength={10} autoComplete="new-password" required /></div>
        <div className="field"><label htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" minLength={10} autoComplete="new-password" required /></div>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
      </form>
    </AuthShell>
  );
}
