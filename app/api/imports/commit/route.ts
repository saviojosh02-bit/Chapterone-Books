import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { dedupeKey } from '@/lib/importParse';

type InRow = { source_row: number; txn_date: string; orig_date: string; description: string; reference: string; orig_amount: string; amount: number; txn_type?: string; raw: Record<string, unknown> };

export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const body = await req.json() as { kind: 'bank' | 'card'; accountId: number; filename: string; columnMap: unknown; rows: InRow[]; rowsTotal: number; skipped: number; duplicates: number };
  const { kind, accountId, rows } = body;
  if (kind !== 'bank' && kind !== 'card') throw new HttpError(400, 'Invalid kind');
  if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(400, 'Nothing to import');
  if (rows.length > 20000) throw new HttpError(400, 'Too many rows in one import');
  const [acct] = kind === 'bank' ? await sql`SELECT id FROM bank_accounts WHERE id=${accountId}` : await sql`SELECT id FROM card_accounts WHERE id=${accountId}`;
  if (!acct) throw new HttpError(400, 'Choose an account');

  const clean = rows.map((r) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.txn_date)) throw new HttpError(400, `Row ${r.source_row}: invalid date`);
    const amount = Math.round(Number(r.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount === 0) throw new HttpError(400, `Row ${r.source_row}: invalid amount`);
    const description = String(r.description ?? '').slice(0, 1000);
    const reference = String(r.reference ?? '').slice(0, 200);
    const base = { source_row: r.source_row, txn_date: r.txn_date, orig_date: String(r.orig_date ?? '').slice(0, 100), description, reference, orig_amount: String(r.orig_amount ?? '').slice(0, 100), raw: r.raw ?? {}, dedupe_key: dedupeKey({ txn_date: r.txn_date, amount, description, reference }) };
    if (kind === 'bank') return { ...base, amount };
    const t = r.txn_type;
    if (t !== 'purchase' && t !== 'refund' && t !== 'payment') throw new HttpError(400, `Row ${r.source_row}: invalid type`);
    if ((t === 'purchase') !== (amount > 0)) throw new HttpError(400, `Row ${r.source_row}: a ${t} must be a ${t === 'purchase' ? 'debit' : 'credit'}`);
    return { ...base, amount: Math.abs(amount), txn_type: t };
  });

  const result = await sql.begin(async (tx) => {
    const [imp] = await tx`INSERT INTO statement_imports (kind, bank_account_id, card_account_id, filename, column_map, rows_total, rows_imported, rows_skipped, rows_duplicate, imported_by)
      VALUES (${kind}, ${kind === 'bank' ? accountId : null}, ${kind === 'card' ? accountId : null}, ${String(body.filename).slice(0, 255)}, ${tx.json(body.columnMap as never)},
              ${body.rowsTotal | 0}, ${clean.length}, ${body.skipped | 0}, ${body.duplicates | 0}, ${user.id}) RETURNING id`;
    const withImp = clean.map((r) => ({ ...r, import_id: imp.id, raw: tx.json(r.raw as never) }));
    for (let i = 0; i < withImp.length; i += 500) {
      const chunk = withImp.slice(i, i + 500);
      if (kind === 'bank') {
        const data = chunk.map((r) => ({ ...r, bank_account_id: accountId }));
        await tx`INSERT INTO bank_transactions ${insertHelper(tx, data, ['bank_account_id', 'import_id', 'source_row', 'txn_date', 'orig_date', 'description', 'reference', 'orig_amount', 'amount', 'raw', 'dedupe_key'])}`;
      } else {
        const data = chunk.map((r) => ({ ...r, card_account_id: accountId }));
        await tx`INSERT INTO card_transactions ${insertHelper(tx, data, ['card_account_id', 'import_id', 'source_row', 'txn_date', 'orig_date', 'description', 'reference', 'orig_amount', 'amount', 'txn_type', 'raw', 'dedupe_key'])}`;
      }
    }
    return imp.id as number;
  });
  await audit(user.id, 'statement_imported', { kind, accountId, importId: result, rows: clean.length });
  return NextResponse.json({ ok: true, importId: result, imported: clean.length });
});

// postgres.js bulk-insert helper with loose typing for mixed row shapes
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function insertHelper(tx: any, rows: Record<string, unknown>[], cols: string[]) {
  return tx(rows, ...cols);
}
