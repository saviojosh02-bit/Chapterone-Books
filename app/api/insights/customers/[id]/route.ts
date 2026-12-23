import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { cleanCustomer, istToday } from '@/lib/insights';

export const PATCH = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await apiUser(req, { admin: true });
  const id = Number((await ctx.params).id);
  const b = (await req.json()) as Record<string, unknown>;
  let r;
  try { r = cleanCustomer(b); } catch (e) { throw new HttpError(400, (e as Error).message); }
  const [clash] = await sql`SELECT id FROM ins_customers WHERE cas_id = ${r.cas_id} AND id <> ${id}`;
  if (clash) throw new HttpError(400, `${r.cas_id} belongs to another student`);
  const [prev] = await sql<{ status: string; start_date: string | null }[]>`SELECT status, start_date::text FROM ins_customers WHERE id=${id}`;
  if (!prev) throw new HttpError(404, 'Student not found');
  // Going Inactive always records the date (today if none given). Coming back from Inactive is a new joining: new start date (today unless changed), status New Admission, no inactive date.
  if (r.status === 'Inactive' && prev.status !== 'Inactive' && !r.inactive_date) r.inactive_date = istToday();
  if (prev.status === 'Inactive' && (r.status === 'Active' || r.status === 'New Admission')) {
    r.status = 'New Admission'; r.inactive_date = null;
    if (!r.start_date || r.start_date === prev.start_date) r.start_date = istToday();
  }
  const [row] = await sql`UPDATE ins_customers SET cas_id=${r.cas_id}, name=${r.name}, start_date=${r.start_date}, inactive_date=${r.inactive_date},
    subjects=${r.subjects}, rate=${r.rate}, batch=${r.batch}, country=${r.country}, currency=${r.currency}, invoice_override=${r.invoice_override},
    verticals=${sql.json(r.verticals as never)}, vlines=${r.vlines ? sql.json(r.vlines as never) : null}, status=${r.status}, notes=${r.notes}, updated_at=now() WHERE id=${id} RETURNING id`;
  if (!row) throw new HttpError(404, 'Student not found');
  await audit(user.id, 'insights.customers.edit', { id });
  return NextResponse.json({ ok: true });
});

export const DELETE = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await apiUser(req, { admin: true });
  const id = Number((await ctx.params).id);
  await sql`DELETE FROM ins_customers WHERE id = ${id}`;
  await audit(user.id, 'insights.customers.delete', { id });
  return NextResponse.json({ ok: true });
});
