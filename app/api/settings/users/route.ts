import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, appUrl, audit, handler, hashToken, HttpError, newToken } from '@/lib/auth';
import { sendEmail } from '@/lib/email';

/** Admin user management: invite, change role, (de)activate, issue a password-reset link. */
export const POST = handler(async (req) => {
  const admin = await apiUser(req, { admin: true });
  const b = await req.json() as { action: 'invite' | 'role' | 'toggle' | 'reset' | 'revoke_invite'; email?: string; name?: string; role?: string; id?: number };
  if (b.action === 'invite') {
    const email = String(b.email || '').toLowerCase().trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter a valid work email');
    const role = b.role === 'admin' ? 'admin' : 'member';
    const [exists] = await sql`SELECT id, active FROM users WHERE email=${email}`;
    if (exists?.active) throw new HttpError(400, 'That person already has access');
    const token = newToken();
    await sql`INSERT INTO invites (token_hash, email, name, role, invited_by, expires_at) VALUES (${hashToken(token)}, ${email}, ${String(b.name || '')}, ${role}, ${admin.id}, now() + interval '7 days')`;
    const link = `${appUrl(req)}/invite?token=${token}`;
    const sent = await sendEmail(email, 'You’re invited to Chapterone Books', `${admin.name || admin.email} invited you to Chapterone Books, the finance workspace for Chapterone Academy.\n\nSet your password here (link valid for 7 days):\n${link}`);
    await audit(admin.id, 'user_invited', { email, role });
    return NextResponse.json({ ok: true, link, emailed: sent });
  }
  if (b.action === 'revoke_invite') {
    await sql`UPDATE invites SET expires_at = now() WHERE email = ${String(b.email)} AND used_at IS NULL`;
    return NextResponse.json({ ok: true });
  }
  const id = Number(b.id);
  if (id === admin.id && (b.action === 'toggle' || b.action === 'role')) throw new HttpError(400, 'You can’t change your own access here');
  if (b.action === 'role') {
    await sql`UPDATE users SET role=${b.role === 'admin' ? 'admin' : 'member'} WHERE id=${id}`;
  } else if (b.action === 'toggle') {
    await sql`UPDATE users SET active = NOT active WHERE id=${id}`;
    await sql`DELETE FROM sessions WHERE user_id=${id}`;
  } else if (b.action === 'reset') {
    const token = newToken();
    await sql`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + interval '24 hours')`;
    await audit(admin.id, 'reset_link_issued', { id });
    return NextResponse.json({ ok: true, link: `${appUrl(req)}/reset?token=${token}` });
  } else throw new HttpError(400, 'Invalid action');
  await audit(admin.id, `user_${b.action}`, { id, role: b.role });
  return NextResponse.json({ ok: true });
});
