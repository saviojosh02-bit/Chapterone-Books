import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { cents, clearBank, loadWithdrawal } from '@/lib/expenses';

/**
 * A bank withdrawal pays the card bill. Link it to card charges, in full or in part.
 * Purchases link with positive amounts, refunds reduce the bill (stored negative).
 * Links may total less than the payment; the rest stays visible as unlinked.
 */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const { bank_txn_id, links } = await req.json() as { bank_txn_id: number; links: { card_txn_id: number; amount: number }[] };
  if (!Array.isArray(links)) throw new HttpError(400, 'Invalid links');
  await sql.begin(async (tx) => {
    const t = await loadWithdrawal(tx, bank_txn_id);
    await clearBank(tx, bank_txn_id);
    let total = 0;
    for (const l of links) {
      const amt = cents(l.amount);
      if (amt <= 0) throw new HttpError(400, 'Enter positive amounts; refunds are deducted automatically');
      const [ct] = await tx`SELECT ct.amount, ct.txn_type, ct.description,
          coalesce((SELECT sum(abs(amount)) FROM card_settlements WHERE card_txn_id=ct.id),0)::numeric AS settled
        FROM card_transactions ct WHERE ct.id=${l.card_txn_id} FOR UPDATE`;
      if (!ct) throw new HttpError(404, 'Card transaction not found');
      if (ct.txn_type === 'payment') throw new HttpError(400, 'Card payments themselves cannot be settled');
      if (cents(ct.settled) + amt > cents(ct.amount)) throw new HttpError(400, `“${ct.description}”: only ₹${(ct.amount - ct.settled).toFixed(2)} is still unsettled`);
      const signed = ct.txn_type === 'refund' ? -amt : amt;
      total += signed;
      await tx`INSERT INTO card_settlements (bank_txn_id, card_txn_id, amount) VALUES (${bank_txn_id}, ${l.card_txn_id}, ${signed / 100})`;
    }
    if (total > cents(t.amount)) throw new HttpError(400, `Linked charges (₹${(total / 100).toFixed(2)}) exceed the bank payment (₹${t.amount.toFixed(2)})`);
    if (total < 0) throw new HttpError(400, 'Linked refunds exceed linked purchases');
    await tx`UPDATE bank_transactions SET category='card_settlement', mapped_by=${user.id}, mapped_at=now() WHERE id=${bank_txn_id}`;
  });
  await audit(user.id, 'card_settlement_linked', { bank_txn_id, links });
  return NextResponse.json({ ok: true });
});
