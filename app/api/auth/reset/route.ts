import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { audit, createSession, handler, hashToken, HttpError } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { token, password } = await req.json();
  if (String(password || '').length < 10) throw new HttpError(400, 'Use at least 10 characters');
  const [r] = await sql`UPDATE password_resets SET used_at = now()
    WHERE token_hash = ${hashToken(String(token || ''))} AND used_at IS NULL AND expires_at > now() RETURNING user_id`;
  if (!r) throw new HttpError(400, 'This reset link is invalid or has expired');
  await sql`UPDATE users SET password_hash = ${await bcrypt.hash(String(password), 12)} WHERE id = ${r.user_id}`;
  await sql`DELETE FROM sessions WHERE user_id = ${r.user_id}`;
  await createSession(r.user_id);
  await audit(r.user_id, 'password_reset', {});
  return NextResponse.json({ ok: true });
});
