import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler } from '@/lib/auth';
import { clearBank, clearCard, insertLines, loadCharge, loadWithdrawal, validateLines, type Line } from '@/lib/expenses';

/** Split one transaction across business units / departments / categories / months. Lines must total the amount. */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const { kind, id, lines } = await req.json() as { kind: 'bank' | 'card'; id: number; lines: Line[] };
  await sql.begin(async (tx) => {
    if (kind === 'bank') {
      const t = await loadWithdrawal(tx, id);
      validateLines(lines, t.amount);
      await clearBank(tx, id);
      await tx`UPDATE bank_transactions SET category='operating_expense', mapped_by=${user.id}, mapped_at=now() WHERE id=${id}`;
      await insertLines(tx, { bank_txn_id: id }, lines);
    } else {
      const t = await loadCharge(tx, id);
      validateLines(lines, t.amount);
      await clearCard(tx, id);
      await tx`UPDATE card_transactions SET category='operating', mapped_by=${user.id}, mapped_at=now() WHERE id=${id}`;
      await insertLines(tx, { card_txn_id: id }, lines, t.sign);
    }
  });
  await audit(user.id, 'expense_split', { kind, id, lines });
  return NextResponse.json({ ok: true });
});
