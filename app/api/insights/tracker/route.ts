import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError } from '@/lib/auth';
import { openMonth, istToday } from '@/lib/insights';

/** Tick a customer as invoiced, or write the reason it was not. Only the open month can change. */
export const PATCH = handler(async (req) => {
  await apiUser(req, { admin: true });
  const b = (await req.json()) as { customer_id?: number; sent?: boolean; note?: string };
  if (!Number.isInteger(b.customer_id)) throw new HttpError(400, 'Unknown customer');
  const month = await openMonth();
  const [c] = await sql`SELECT id FROM ins_customers WHERE id = ${b.customer_id!}`;
  if (!c) throw new HttpError(404, 'Customer not found');
  await sql`INSERT INTO ins_invoices (month, customer_id) VALUES (${month}, ${b.customer_id!}) ON CONFLICT DO NOTHING`;
  if (typeof b.sent === 'boolean') await sql`UPDATE ins_invoices SET sent = ${b.sent}, sent_date = ${b.sent ? istToday() : null} WHERE month = ${month} AND customer_id = ${b.customer_id!}`;
  if (typeof b.note === 'string') await sql`UPDATE ins_invoices SET note = ${b.note.slice(0, 300)} WHERE month = ${month} AND customer_id = ${b.customer_id!}`;
  return NextResponse.json({ ok: true });
});
