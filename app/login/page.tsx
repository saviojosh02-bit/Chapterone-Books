'use client';
import { useState } from 'react';
import AuthShell from '@/components/AuthShell';
import { api } from '@/components/useApi';

export default function Login() {
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr(''); setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      await api('/api/auth/login', { email: f.get('email'), password: f.get('password') });
      window.location.href = '/workspaces';
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <AuthShell>
      <form onSubmit={submit}>
        <div className="lg2-head"><h1>Sign in</h1><p>Use the email and password given to you.</p></div>
        {err && <div className="notice err">{err}</div>}
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" placeholder="you@chapteroneacademy.com" required /></div>
        <div className="field"><label htmlFor="password">Password</label>
          <div className="lg-pw"><input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" required />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button></div></div>
        <div className="ax-row"><a href="/forgot">Forgot password?</a></div>
        <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="ax-sec">Private workspace for Chapterone Academy</p>
      </form>
    </AuthShell>
  );
}
