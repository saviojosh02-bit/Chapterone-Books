import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

/** Deletes an import and its transactions (only if none of them have been mapped or linked). */
export const DELETE = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await apiUser(req, { admin: true });
  const id = Number((await ctx.params).id);
  const [{ used }] = await sql`
    SELECT ((SELECT count(*) FROM bank_transactions WHERE import_id=${id} AND category IS NOT NULL)
          + (SELECT count(*) FROM card_transactions WHERE import_id=${id} AND category IS NOT NULL)
          + (SELECT count(*) FROM card_settlements cs JOIN card_transactions ct ON ct.id=cs.card_txn_id WHERE ct.import_id=${id}))::int AS used`;
  if (used > 0) throw new HttpError(400, `${used} transaction(s) from this import are already mapped or linked. Clear those first.`);
  await sql`DELETE FROM statement_imports WHERE id=${id}`;
  await audit(user.id, 'import_deleted', { id });
  return NextResponse.json({ ok: true });
});
