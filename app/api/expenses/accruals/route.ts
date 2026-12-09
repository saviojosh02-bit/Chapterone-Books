import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { cents, insertLines, validateLines, type Line } from '@/lib/expenses';
import { isMonth } from '@/lib/months';

type Body = { id?: number; entity_id: number; vendor: string; description: string; accrual_month: string; amount: number;
  paid_via: 'bank' | 'deducted'; paid_date: string | null; notes?: string; lines: Line[] };

/** Create or update an accrued expense (recorded before it is paid). */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const b = await req.json() as Body;
  if (!b.entity_id) throw new HttpError(400, 'Choose the entity');
  if (!String(b.vendor || '').trim()) throw new HttpError(400, 'Enter the vendor');
  const month = String(b.accrual_month || '').slice(0, 7);
  if (!isMonth(month)) throw new HttpError(400, 'Choose the accrual month');
  if (!(cents(b.amount) > 0)) throw new HttpError(400, 'Enter a positive amount');
  if (b.paid_via === 'deducted' && !/^\d{4}-\d{2}-\d{2}$/.test(String(b.paid_date || ''))) throw new HttpError(400, 'Enter the date the amount was deducted');
  const lines = (b.lines ?? []).map((l) => ({ ...l, accrual_month: l.accrual_month || month }));
  validateLines(lines, b.amount);
  const id = await sql.begin(async (tx) => {
    let id = b.id;
    const vals = { entity_id: b.entity_id, vendor: String(b.vendor).trim().slice(0, 200), description: String(b.description || '').slice(0, 500),
      accrual_month: `${month}-01`, amount: cents(b.amount) / 100, paid_via: b.paid_via === 'deducted' ? 'deducted' : 'bank',
      paid_date: b.paid_via === 'deducted' ? b.paid_date : null, notes: String(b.notes || '').slice(0, 1000) };
    if (id) {
      const [{ paid }] = await tx`SELECT coalesce(sum(amount),0)::numeric AS paid FROM accrual_payments WHERE accrued_expense_id=${id}`;
      if (paid > vals.amount + 0.001) throw new HttpError(400, `₹${paid} has already been paid against this accrual. The amount can't be lower.`);
      if (paid > 0 && vals.paid_via === 'deducted') throw new HttpError(400, 'This accrual already has bank payments linked');
      await tx`UPDATE accrued_expenses SET ${tx(vals)} WHERE id=${id}`;
      await tx`DELETE FROM allocations WHERE accrued_expense_id=${id}`;
    } else {
      [{ id }] = await tx`INSERT INTO accrued_expenses ${tx({ ...vals, created_by: user.id })} RETURNING id`;
    }
    await insertLines(tx, { accrued_expense_id: id }, lines);
    return id;
  });
  await audit(user.id, b.id ? 'accrual_updated' : 'accrual_created', { id, ...b });
  return NextResponse.json({ ok: true, id });
});

export const DELETE = handler(async (req) => {
  const user = await apiUser(req);
  const id = Number(new URL(req.url).searchParams.get('id'));
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM accrual_payments WHERE accrued_expense_id=${id}`;
  if (n) throw new HttpError(400, 'Unlink the bank payment(s) first');
  await sql`DELETE FROM accrued_expenses WHERE id=${id}`;
  await audit(user.id, 'accrual_deleted', { id });
  return NextResponse.json({ ok: true });
});
