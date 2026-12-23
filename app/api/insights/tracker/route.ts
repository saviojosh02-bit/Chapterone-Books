import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError } from '@/lib/auth';
import { openMonth, istToday } from '@/lib/insights';

/** Invoicing tracker edits for the open month: tick (Active), raised / not raised (New Admission), sent again, amount actually invoiced, and the reason. */
export const PATCH = handler(async (req) => {
  await apiUser(req, { admin: true });
  const b = (await req.json()) as { customer_id?: number; sent?: boolean; note?: string; skipped?: boolean; again?: boolean; actual?: number | null };
  if (!Number.isInteger(b.customer_id)) throw new HttpError(400, 'Unknown customer');
  const id = b.customer_id!;
  const month = await openMonth();
  const [c] = await sql`SELECT id FROM ins_customers WHERE id = ${id}`;
  if (!c) throw new HttpError(404, 'Customer not found');
  await sql`INSERT INTO ins_invoices (month, customer_id) VALUES (${month}, ${id}) ON CONFLICT DO NOTHING`;
  if (typeof b.sent === 'boolean') await sql`UPDATE ins_invoices SET sent = ${b.sent}, sent_date = ${b.sent ? istToday() : null} WHERE month = ${month} AND customer_id = ${id}`;
  if (typeof b.skipped === 'boolean') await sql`UPDATE ins_invoices SET skipped = ${b.skipped} WHERE month = ${month} AND customer_id = ${id}`;
  if (typeof b.again === 'boolean') await sql`UPDATE ins_invoices SET sent_again = ${b.again} WHERE month = ${month} AND customer_id = ${id}`;
  if (b.actual === null) await sql`UPDATE ins_invoices SET actual = NULL WHERE month = ${month} AND customer_id = ${id}`;
  else if (typeof b.actual === 'number') {
    if (!Number.isFinite(b.actual) || b.actual < 0) throw new HttpError(400, 'Enter an amount of zero or more');
    await sql`UPDATE ins_invoices SET actual = ${b.actual} WHERE month = ${month} AND customer_id = ${id}`;
  }
  if (typeof b.note === 'string') await sql`UPDATE ins_invoices SET note = ${b.note.slice(0, 300)} WHERE month = ${month} AND customer_id = ${id}`;
  return NextResponse.json({ ok: true });
});
