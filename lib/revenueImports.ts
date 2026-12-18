import 'server-only';
import type { Sql, TransactionSql } from 'postgres';
type Tx = Sql | TransactionSql;
import { HttpError } from '@/lib/auth';

export type Basis = 'accrual' | 'cash';
const col = (b: Basis) => (b === 'accrual' ? 'invoices_raised' : 'cash_received');

/** Writes an import's vertical split into revenue_entries (invoices_raised for accrual, cash_received for cash). */
export async function mirrorSplit(tx: Tx, imp: { month: string; entity_id: number; basis: Basis; split: Record<string, number> }, userId: number) {
  const bus = await tx<{ id: number }[]>`SELECT id FROM business_units WHERE earns_revenue AND active`;
  for (const b of bus) {
    const v = Math.round((Number(imp.split[String(b.id)]) || 0) * 100) / 100;
    if (imp.basis === 'accrual')
      await tx`INSERT INTO revenue_entries (month, entity_id, bu_id, invoices_raised, updated_by, updated_at) VALUES (${imp.month}, ${imp.entity_id}, ${b.id}, ${v}, ${userId}, now())
        ON CONFLICT (month, entity_id, bu_id) DO UPDATE SET invoices_raised = EXCLUDED.invoices_raised, updated_by = EXCLUDED.updated_by, updated_at = now()`;
    else
      await tx`INSERT INTO revenue_entries (month, entity_id, bu_id, cash_received, updated_by, updated_at) VALUES (${imp.month}, ${imp.entity_id}, ${b.id}, ${v}, ${userId}, now())
        ON CONFLICT (month, entity_id, bu_id) DO UPDATE SET cash_received = EXCLUDED.cash_received, updated_by = EXCLUDED.updated_by, updated_at = now()`;
  }
}

/** Removes an import's figures from revenue_entries (sets that column to NULL and drops rows left empty). */
export async function clearMirror(tx: Tx, imp: { month: string; entity_id: number; basis: Basis }, userId: number) {
  if (imp.basis === 'accrual') await tx`UPDATE revenue_entries SET invoices_raised = NULL, updated_by = ${userId}, updated_at = now() WHERE month = ${imp.month} AND entity_id = ${imp.entity_id}`;
  else await tx`UPDATE revenue_entries SET cash_received = NULL, updated_by = ${userId}, updated_at = now() WHERE month = ${imp.month} AND entity_id = ${imp.entity_id}`;
  await tx`DELETE FROM revenue_entries WHERE month = ${imp.month} AND entity_id = ${imp.entity_id}
    AND invoices_raised IS NULL AND cash_received IS NULL AND billing_target IS NULL AND collection_target IS NULL`;
}

export function checkSplit(split: unknown, total: number): Record<string, number> {
  if (!split || typeof split !== 'object') throw new HttpError(400, 'Enter the split by vertical');
  const out: Record<string, number> = {};
  let sum = 0;
  for (const [k, v] of Object.entries(split as Record<string, unknown>)) {
    const n = Number(v);
    if (!/^\d+$/.test(k) || !Number.isFinite(n) || n < 0 || n > 1e12) throw new HttpError(400, 'Invalid amount in the split');
    out[k] = Math.round(n * 100) / 100; sum += out[k];
  }
  if (Math.abs(Math.round(sum * 100) - Math.round(total * 100)) !== 0) throw new HttpError(400, 'The split must add up to the total before it can be saved');
  return out;
}
export { col as _col };
