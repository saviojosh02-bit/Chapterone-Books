'use client';
import { useState } from 'react';
import AuthShell from '@/components/AuthShell';
import { api } from '@/components/useApi';
export default function Setup() {
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('');
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try { await api('/api/auth/setup', f); window.location.href = '/workspaces'; } catch (e) { setErr((e as Error).message); }
  }
  return (
    <AuthShell>
      <form onSubmit={submit}>
        <div><div className="eyebrow">First-time setup</div><h1 style={{ marginTop: 6 }}>Create the first admin</h1>
          <p className="muted small">Works only while no users exist, with the SETUP_TOKEN from your environment variables.</p></div>
        {err && <div className="notice err">{err}</div>}
        <div className="field"><label>Setup token</label><input name="setupToken" type="password" required /></div>
        <div className="field"><label>Name</label><input name="name" required /></div>
        <div className="field"><label>Work email</label><input name="email" type="email" required /></div>
        <div className="field"><label>Password (10+ characters)</label><input name="password" type="password" minLength={10} required /></div>
        <button className="btn">Create admin</button>
      </form>
    </AuthShell>
  );
}
