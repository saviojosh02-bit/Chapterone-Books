import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { clearBank, clearCard, insertLines, loadCharge, loadWithdrawal } from '@/lib/expenses';
import { isMonth } from '@/lib/months';

type Item = { kind: 'bank' | 'card'; id: number };
type Body = { items: Item[]; action: 'operating' | 'non_operating' | 'internal_transfer' | 'clear';
  allocation?: { bu_id: number; department_id: number | null; category_id: number; accrual_month: string | null }; notes?: string };

/** Bulk classification: one common classification applied to every selected transaction (full amount each). */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const b = await req.json() as Body;
  if (!Array.isArray(b.items) || !b.items.length) throw new HttpError(400, 'Select at least one transaction');
  if (b.items.length > 1000) throw new HttpError(400, 'Too many transactions at once');
  if (b.action === 'operating') {
    const a = b.allocation;
    if (!a?.bu_id || !a.category_id) throw new HttpError(400, 'Choose a business unit and expense category');
    if (a.accrual_month && !isMonth(a.accrual_month.slice(0, 7))) throw new HttpError(400, 'Invalid accrual month');
  }
  if (!['operating', 'non_operating', 'internal_transfer', 'clear'].includes(b.action)) throw new HttpError(400, 'Invalid action');

  await sql.begin(async (tx) => {
    for (const it of b.items) {
      if (it.kind === 'bank') {
        const t = await loadWithdrawal(tx, it.id);
        await clearBank(tx, t.id);
        if (b.action === 'clear') continue;
        const category = b.action === 'operating' ? 'operating_expense' : b.action;
        await tx`UPDATE bank_transactions SET category=${category}, mapped_by=${user.id}, mapped_at=now() WHERE id=${t.id}`;
        if (b.action === 'operating') {
          const a = b.allocation!;
          await insertLines(tx, { bank_txn_id: t.id }, [{ ...a, accrual_month: a.accrual_month || t.txn_date.slice(0, 7), amount: t.amount }]);
        }
      } else {
        const t = await loadCharge(tx, it.id);
        if (b.action === 'internal_transfer') throw new HttpError(400, 'Card charges can be operating or non-operating');
        await clearCard(tx, t.id);
        if (b.action === 'clear') continue;
        await tx`UPDATE card_transactions SET category=${b.action}, mapped_by=${user.id}, mapped_at=now() WHERE id=${t.id}`;
        if (b.action === 'operating') {
          const a = b.allocation!;
          await insertLines(tx, { card_txn_id: t.id }, [{ ...a, accrual_month: a.accrual_month || t.txn_date.slice(0, 7), amount: t.amount }], t.sign);
        }
      }
    }
  });
  await audit(user.id, 'expenses_mapped', b);
  return NextResponse.json({ ok: true });
});
