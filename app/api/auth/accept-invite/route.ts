import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db';
import { audit, createSession, handler, hashToken, HttpError } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { token, password, name } = await req.json();
  if (String(password || '').length < 10) throw new HttpError(400, 'Use at least 10 characters');
  const hash = await bcrypt.hash(String(password), 12);
  const userId = await sql.begin(async (tx) => {
    const [inv] = await tx`UPDATE invites SET used_at = now()
      WHERE token_hash = ${hashToken(String(token || ''))} AND used_at IS NULL AND expires_at > now() RETURNING *`;
    if (!inv) throw new HttpError(400, 'This invite link is invalid or has expired');
    const [u] = await tx`INSERT INTO users (email, name, password_hash, role) VALUES (${inv.email}, ${String(name || inv.name || '')}, ${hash}, ${inv.role})
      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, active = true, name = EXCLUDED.name RETURNING id`;
    return u.id as number;
  });
  await createSession(userId);
  await audit(userId, 'invite_accepted', {});
  return NextResponse.json({ ok: true });
});
