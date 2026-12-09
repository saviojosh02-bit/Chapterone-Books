import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { audit, createSession, handler, HttpError } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { email, password } = await req.json();
  const e = String(email || '').toLowerCase().trim();
  if (!e || !password) throw new HttpError(400, 'Enter your email and password');
  const [{ fails }] = await sql`SELECT count(*)::int AS fails FROM audit_log
    WHERE action='login_failed' AND detail->>'email' = ${e} AND created_at > now() - interval '15 minutes'`;
  if (fails >= 8) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');
  const [u] = await sql`SELECT id, password_hash, active FROM users WHERE email = ${e}`;
  const ok = u && u.active && (await bcrypt.compare(String(password), u.password_hash));
  if (!ok) {
    await audit(null, 'login_failed', { email: e });
    throw new HttpError(401, 'Email or password is incorrect');
  }
  await createSession(u.id);
  await audit(u.id, 'login', {});
  return NextResponse.json({ ok: true });
});
