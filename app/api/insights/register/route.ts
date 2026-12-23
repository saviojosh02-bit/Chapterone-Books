import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';

/** Edit the reason of one student in a closed month's register (admin only). */
export const PATCH = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as { month?: string; cas_id?: string; note?: string };
  if (!b.month || !/^\d{4}-\d{2}$/.test(b.month) || !b.cas_id || typeof b.note !== 'string') throw new HttpError(400, 'Missing month, student or reason');
  const [m] = await sql<{ status: string }[]>`SELECT status FROM ins_months WHERE month = ${b.month + '-01'}::date`;
  if (!m || m.status !== 'closed') throw new HttpError(400, 'Only closed months are edited here');
  const note = b.note.trim().slice(0, 300);
  const r = await sql`UPDATE ins_invoices SET note = ${note} WHERE month = ${b.month + '-01'}::date AND snap->>'cas_id' = ${b.cas_id}`;
  if (!r.count) throw new HttpError(404, 'Student not found in that month');
  await audit(u.id, 'register.reason', { month: b.month, cas_id: b.cas_id, note });
  return NextResponse.json({ ok: true });
});
