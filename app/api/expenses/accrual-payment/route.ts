import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { cents, clearBank, loadWithdrawal } from '@/lib/expenses';

/** Link a bank withdrawal to one or more accrued expenses. Links must total the withdrawal. */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const { bank_txn_id, links } = await req.json() as { bank_txn_id: number; links: { accrued_expense_id: number; amount: number }[] };
  if (!Array.isArray(links) || !links.length) throw new HttpError(400, 'Choose the accrued expense(s) this payment settles');
  await sql.begin(async (tx) => {
    const t = await loadWithdrawal(tx, bank_txn_id);
    const sum = links.reduce((s, l) => s + cents(l.amount), 0);
    if (links.some((l) => cents(l.amount) <= 0)) throw new HttpError(400, 'Amounts must be positive');
    if (sum !== cents(t.amount)) throw new HttpError(400, `Linked amounts total ₹${(sum / 100).toFixed(2)} but the payment is ₹${t.amount.toFixed(2)}`);
    await clearBank(tx, bank_txn_id);
    for (const l of links) {
      const [ae] = await tx`SELECT ae.amount, ae.paid_via, coalesce((SELECT sum(amount) FROM accrual_payments WHERE accrued_expense_id=ae.id),0)::numeric AS paid
        FROM accrued_expenses ae WHERE ae.id=${l.accrued_expense_id} FOR UPDATE`;
      if (!ae) throw new HttpError(404, 'Accrued expense not found');
      if (ae.paid_via === 'deducted') throw new HttpError(400, 'That accrual was deducted at source and needs no bank payment');
      if (cents(ae.paid) + cents(l.amount) > cents(ae.amount)) throw new HttpError(400, `₹${l.amount} is more than the ₹${(ae.amount - ae.paid).toFixed(2)} still outstanding on that accrual`);
      await tx`INSERT INTO accrual_payments (bank_txn_id, accrued_expense_id, amount) VALUES (${bank_txn_id}, ${l.accrued_expense_id}, ${cents(l.amount) / 100})`;
    }
    await tx`UPDATE bank_transactions SET category='accrual_payment', mapped_by=${user.id}, mapped_at=now() WHERE id=${bank_txn_id}`;
  });
  await audit(user.id, 'accrual_payment_linked', { bank_txn_id, links });
  return NextResponse.json({ ok: true });
});
