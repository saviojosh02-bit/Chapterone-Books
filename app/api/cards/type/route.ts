import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

/** Switch a card credit between refund and payment (purchases stay purchases). Clears mapping. */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const { id, txn_type } = await req.json();
  if (txn_type !== 'refund' && txn_type !== 'payment') throw new HttpError(400, 'Invalid type');
  const [t] = await sql`SELECT txn_type FROM card_transactions WHERE id=${id}`;
  if (!t || t.txn_type === 'purchase') throw new HttpError(400, 'Only card credits can be switched');
  await sql.begin(async (tx) => {
    await tx`DELETE FROM allocations WHERE card_txn_id=${id}`;
    await tx`DELETE FROM card_settlements WHERE card_txn_id=${id}`;
    await tx`UPDATE card_transactions SET txn_type=${txn_type}, category=NULL WHERE id=${id}`;
  });
  await audit(user.id, 'card_type_changed', { id, txn_type });
  return NextResponse.json({ ok: true });
});
