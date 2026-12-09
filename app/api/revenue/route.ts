import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { isMonth } from '@/lib/months';

type Row = { entity_id: number; bu_id: number; invoices_raised: number | null; cash_received: number | null; billing_target: number | null; collection_target: number | null };
const num = (v: unknown) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw new HttpError(400, `Invalid amount: ${v}`);
  return Math.round(n * 100) / 100;
};

export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const { month, rows } = (await req.json()) as { month: string; rows: Row[] };
  if (!isMonth(month)) throw new HttpError(400, 'Invalid month');
  if (!Array.isArray(rows) || rows.length > 500) throw new HttpError(400, 'Invalid rows');
  const m = `${month}-01`;
  await sql.begin(async (tx) => {
    for (const r of rows) {
      const v = { inv: num(r.invoices_raised), cash: num(r.cash_received), bt: num(r.billing_target), ct: num(r.collection_target) };
      if (v.inv === null && v.cash === null && v.bt === null && v.ct === null) {
        await tx`DELETE FROM revenue_entries WHERE month=${m} AND entity_id=${r.entity_id} AND bu_id=${r.bu_id}`;
      } else {
        await tx`INSERT INTO revenue_entries (month, entity_id, bu_id, invoices_raised, cash_received, billing_target, collection_target, updated_by, updated_at)
          VALUES (${m}, ${r.entity_id}, ${r.bu_id}, ${v.inv}, ${v.cash}, ${v.bt}, ${v.ct}, ${user.id}, now())
          ON CONFLICT (month, entity_id, bu_id) DO UPDATE SET invoices_raised=EXCLUDED.invoices_raised, cash_received=EXCLUDED.cash_received,
            billing_target=EXCLUDED.billing_target, collection_target=EXCLUDED.collection_target, updated_by=EXCLUDED.updated_by, updated_at=now()`;
      }
    }
  });
  await audit(user.id, 'revenue_saved', { month, rows: rows.length });
  return NextResponse.json({ ok: true });
});
