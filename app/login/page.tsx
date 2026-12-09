'use client';
import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { api } from '@/components/useApi';

export default function Login() {
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(''); setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      await api('/api/auth/login', { email: f.get('email'), password: f.get('password') });
      window.location.href = '/overview';
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <AuthShell>
      <form onSubmit={submit}>
        <div><div className="eyebrow">Chapterone Books</div><h1 style={{ marginTop: 6 }}>Sign in</h1></div>
        {err && <div className="notice err">{err}</div>}
        <div className="field"><label htmlFor="email">Work email</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
        <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <Link href="/forgot" className="small">Forgot your password?</Link>
      </form>
    </AuthShell>
  );
}
