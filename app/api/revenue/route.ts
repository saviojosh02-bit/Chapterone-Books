import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { isMonth } from '@/lib/months';

type Row = { entity_id: number; bu_id: number; invoices_raised: number | null; cash_received: number | null };
const num = (v: unknown) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1e12) throw new HttpError(400, `Invalid amount: ${v}`);
  return Math.round(n * 100) / 100;
};

/** One month's billed and cash figures for every entity and revenue vertical. */
export const GET = handler(async (req) => {
  await apiUser(req);
  const month = new URL(req.url).searchParams.get('month');
  if (!isMonth(month)) throw new HttpError(400, 'Invalid month');
  const rows = await sql`SELECT entity_id, bu_id, invoices_raised, cash_received FROM revenue_entries WHERE month = ${month + '-01'}`;
  return NextResponse.json({ month, rows });
});

/** Saves billed (accrual) and cash received. Targets on the same rows are left untouched. */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const { month, rows } = (await req.json()) as { month: string; rows: Row[] };
  if (!isMonth(month)) throw new HttpError(400, 'Invalid month');
  if (!Array.isArray(rows) || rows.length > 100) throw new HttpError(400, 'Invalid rows');
  const m = `${month}-01`;
  await sql.begin(async (tx) => {
    for (const r of rows) {
      if (!Number.isInteger(r.entity_id) || !Number.isInteger(r.bu_id)) throw new HttpError(400, 'Invalid row');
      const inv = num(r.invoices_raised), cash = num(r.cash_received);
      await tx`INSERT INTO revenue_entries (month, entity_id, bu_id, invoices_raised, cash_received, updated_by, updated_at)
        VALUES (${m}, ${r.entity_id}, ${r.bu_id}, ${inv}, ${cash}, ${user.id}, now())
        ON CONFLICT (month, entity_id, bu_id) DO UPDATE SET invoices_raised = EXCLUDED.invoices_raised,
          cash_received = EXCLUDED.cash_received, updated_by = EXCLUDED.updated_by, updated_at = now()`;
      await tx`DELETE FROM revenue_entries WHERE month = ${m} AND entity_id = ${r.entity_id} AND bu_id = ${r.bu_id}
        AND invoices_raised IS NULL AND cash_received IS NULL AND billing_target IS NULL AND collection_target IS NULL`;
    }
  });
  await audit(user.id, 'revenue_saved', { month, rows: rows.length });
  return NextResponse.json({ ok: true });
});
