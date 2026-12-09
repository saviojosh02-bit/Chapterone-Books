import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { timingSafeEqual } from 'node:crypto';
import { sql } from '@/lib/db';
import { audit, createSession, handler, HttpError } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { setupToken, name, email, password } = await req.json();
  const expected = process.env.SETUP_TOKEN || '';
  const given = String(setupToken || '');
  if (expected.length < 12 || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected)))
    throw new HttpError(403, 'Setup token is not valid (SETUP_TOKEN must be set, 12+ characters)');
  if (String(password || '').length < 10) throw new HttpError(400, 'Use at least 10 characters');
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM users`;
  if (n > 0) throw new HttpError(403, 'Setup is already complete. Sign in instead.');
  const [u] = await sql`INSERT INTO users (email, name, password_hash, role)
    VALUES (${String(email).toLowerCase().trim()}, ${String(name || '')}, ${await bcrypt.hash(String(password), 12)}, 'admin') RETURNING id`;
  await createSession(u.id);
  await audit(u.id, 'setup_admin', {});
  return NextResponse.json({ ok: true });
});
