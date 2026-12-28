import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { cleanPerms } from '@/lib/access';

/** Admin only: the list of emails allowed to sign in with Google, and what each can open. Nothing is emailed from here. */
export const POST = handler(async (req) => {
  const admin = await apiUser(req, { admin: true });
  const b = await req.json() as { action: 'add' | 'save' | 'toggle' | 'remove'; email?: string; name?: string; is_admin?: boolean; perms?: unknown };
  const email = String(b.email || '').toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Enter a valid email');
  const self = email === admin.email.toLowerCase();
  if (b.action === 'add') {
    const [x] = await sql`SELECT 1 FROM access_list WHERE email = ${email}`;
    if (x) throw new HttpError(400, 'That email is already on the list');
    await sql`INSERT INTO access_list (email, name, is_admin, perms, added_by) VALUES (${email}, ${String(b.name || '').trim()}, ${!!b.is_admin}, ${sql.json(cleanPerms(b.perms))}, ${admin.id})`;
  } else if (b.action === 'save') {
    if (self && !b.is_admin) throw new HttpError(400, 'You can’t remove your own admin access');
    await sql`UPDATE access_list SET name = ${String(b.name || '').trim()}, is_admin = ${!!b.is_admin}, perms = ${sql.json(cleanPerms(b.perms))} WHERE email = ${email}`;
    await sql`UPDATE users SET role = ${b.is_admin ? 'admin' : 'member'} WHERE lower(email) = ${email}`;
  } else if (b.action === 'toggle') {
    if (self) throw new HttpError(400, 'You can’t switch off your own access');
    const [r] = await sql`UPDATE access_list SET active = NOT active WHERE email = ${email} RETURNING active`;
    if (r && !r.active) await sql`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE lower(email) = ${email})`;
  } else if (b.action === 'remove') {
    if (self) throw new HttpError(400, 'You can’t remove your own access');
    await sql`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE lower(email) = ${email})`;
    await sql`DELETE FROM access_list WHERE email = ${email}`;
    await sql`UPDATE users SET active = false WHERE lower(email) = ${email}`;
  } else throw new HttpError(400, 'Invalid action');
  await audit(admin.id, `access_${b.action}`, { email, is_admin: b.is_admin, perms: b.perms });
  return NextResponse.json({ ok: true });
});
