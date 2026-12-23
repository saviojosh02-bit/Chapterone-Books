import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { cleanCustomer } from '@/lib/insights';

/** Adds one or many customers. Admins only. */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const body = (await req.json()) as { customers?: Record<string, unknown>[] };
  const list = body.customers ?? [];
  if (!list.length || list.length > 200) throw new HttpError(400, 'Add between 1 and 200 customers at a time');
  let rows;
  try { rows = list.map(cleanCustomer); } catch (e) { throw new HttpError(400, (e as Error).message); }
  const ids = rows.map((r) => r.cas_id);
  if (new Set(ids).size !== ids.length) throw new HttpError(400, 'The same CAS ID appears twice in your list');
  const dup = await sql<{ cas_id: string }[]>`SELECT cas_id FROM ins_customers WHERE cas_id = ANY(${ids})`;
  if (dup.length) throw new HttpError(400, `Already added: ${dup.map((d) => d.cas_id).join(', ')}`);
  await sql.begin(async (tx) => {
    for (const r of rows) await tx`INSERT INTO ins_customers ${tx(r as never, 'cas_id', 'name', 'start_date', 'inactive_date', 'subjects', 'rate', 'batch', 'country', 'currency', 'invoice_override', 'status', 'notes')}`;
    for (const r of rows) await tx`UPDATE ins_customers SET verticals = ${tx.json(r.verticals as never)}, vlines = ${r.vlines ? tx.json(r.vlines as never) : null} WHERE cas_id = ${r.cas_id}`;
  });
  await audit(user.id, 'insights.customers.add', { count: rows.length });
  return NextResponse.json({ ok: true, added: rows.length });
});

/** Bulk actions on ticked customers: delete, or set the status. */
export const PATCH = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const b = (await req.json()) as { ids?: number[]; action?: string; status?: string };
  const ids = (b.ids ?? []).filter((n) => Number.isInteger(n));
  if (!ids.length) throw new HttpError(400, 'Tick at least one student');
  if (b.action === 'delete') await sql`DELETE FROM ins_customers WHERE id = ANY(${ids})`;
  else if (b.action === 'status' && ['Active', 'Inactive', 'New Admission', 'Needs update'].includes(String(b.status))) {
    const st = String(b.status);
    if (st === 'Active' || st === 'New Admission') {
      // Coming back from Inactive is a new joining: New Admission with today's start date (India time). The earlier joining and churn stay in the history.
      await sql`UPDATE ins_customers SET
        start_date = CASE WHEN status = 'Inactive' THEN (now() AT TIME ZONE 'Asia/Kolkata')::date ELSE start_date END,
        status = CASE WHEN status = 'Inactive' THEN 'New Admission' ELSE ${st} END, inactive_date = NULL, updated_at = now() WHERE id = ANY(${ids})`;
    } else {
      await sql`UPDATE ins_customers SET status = ${st}, updated_at = now(),
        inactive_date = CASE WHEN ${st} = 'Inactive' THEN COALESCE(inactive_date, (now() AT TIME ZONE 'Asia/Kolkata')::date) ELSE NULL END WHERE id = ANY(${ids})`;
    }
  } else throw new HttpError(400, 'Unknown action');
  await audit(user.id, `insights.customers.${b.action}`, { ids });
  return NextResponse.json({ ok: true });
});
