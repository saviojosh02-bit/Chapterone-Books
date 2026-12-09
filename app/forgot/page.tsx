'use client';
import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { api } from '@/components/useApi';

export default function Forgot() {
  const [done, setDone] = useState(false); const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('');
    try { await api('/api/auth/forgot', { email: new FormData(e.currentTarget).get('email') }); setDone(true); }
    catch (e) { setErr((e as Error).message); }
  }
  return (
    <AuthShell>
      <form onSubmit={submit}>
        <div><div className="eyebrow">Password recovery</div><h1 style={{ marginTop: 6 }}>Reset password</h1></div>
        {done ? (
          <div className="notice ok">If that email belongs to an active account, a reset link is on its way. If email isn’t set up for this workspace, ask an admin for a reset link from Settings → Users.</div>
        ) : (<>
          {err && <div className="notice err">{err}</div>}
          <div className="field"><label htmlFor="email">Work email</label><input id="email" name="email" type="email" required /></div>
          <button className="btn">Send reset link</button>
        </>)}
        <Link href="/login" className="small">Back to sign in</Link>
      </form>
    </AuthShell>
  );
}
