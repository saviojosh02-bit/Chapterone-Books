import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { audit, createSession, handler, HttpError } from '@/lib/auth';

/**
 * One shared workspace login. The email and a bcrypt hash of the password live in
 * Vercel environment variables (SHARED_LOGIN_EMAIL, SHARED_LOGIN_HASH), never in the repo.
 * Individual user rows (if any exist) still work too.
 */
export const POST = handler(async (req) => {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL && !process.env.POSTGRES_URL_NON_POOLING) throw new HttpError(503, 'The database isn’t connected yet. Add Neon Postgres in Vercel → Storage, then redeploy.');
  const { email, password } = await req.json();
  const e = String(email || '').toLowerCase().trim();
  const pw = String(password || '');
  if (!e || !pw) throw new HttpError(400, 'Enter your email and password');
  const [{ fails }] = await sql`SELECT count(*)::int AS fails FROM audit_log
    WHERE action='login_failed' AND detail->>'email' = ${e} AND created_at > now() - interval '15 minutes'`;
  if (fails >= 8) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');

  const sharedEmail = (process.env.SHARED_LOGIN_EMAIL || '').toLowerCase().trim();
  const sharedHash = process.env.SHARED_LOGIN_HASH || '';
  let userId: number | null = null;

  if (sharedEmail && sharedHash && e === sharedEmail) {
    if (await bcrypt.compare(pw, sharedHash)) {
      const [u] = await sql`INSERT INTO users (email, name, password_hash, role) VALUES (${e}, 'Chapterone Academy', ${sharedHash}, 'admin')
        ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, active = true, role = 'admin' RETURNING id`;
      userId = u.id;
    }
  } else {
    const [u] = await sql`SELECT id, password_hash, active FROM users WHERE email = ${e}`;
    if (u && u.active && (await bcrypt.compare(pw, u.password_hash))) userId = u.id;
  }

  if (!userId) {
    await audit(null, 'login_failed', { email: e });
    throw new HttpError(401, 'Email or password is incorrect');
  }
  await createSession(userId);
  await audit(userId, 'login', {});
  return NextResponse.json({ ok: true });
});
