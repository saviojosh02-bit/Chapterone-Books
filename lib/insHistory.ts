import type { Sql, TransactionSql } from 'postgres';
import { sql } from '@/lib/db';
import { invoiceOf, inrOf, verticalShares, VERTICALS, type Customer } from '@/lib/insights';

/** [students, INR] per country or per vertical. */
export type Split = Record<string, [number, number]>;
export type MonthFig = {
  joined: number; joined_inr: number; churned: number; churned_inr: number;
  j_country: Split; j_vertical: Split; c_country: Split; c_vertical: Split;
  active: number | null; saved: boolean;
};

export const emptyFig = (): MonthFig => ({ joined: 0, joined_inr: 0, churned: 0, churned_inr: 0, j_country: {}, j_vertical: {}, c_country: {}, c_vertical: {}, active: null, saved: false });
const monthOf = (d: string | null) => (d ?? '').slice(0, 7);
const add = (s: Split, k: string, inr: number) => { const a = s[k] ?? (s[k] = [0, 0]); a[0] += 1; a[1] += inr; };

/** The verticals a student left: the ones marked Inactive, or (if none are) the ones still marked Active. */
export function churnVerticals(c: Pick<Customer, 'verticals'>): string[] {
  const left = VERTICALS.filter((v) => c.verticals?.[v] === 'Inactive');
  return left.length ? [...left] : VERTICALS.filter((v) => c.verticals?.[v] === 'Active');
}

/**
 * Joining and churn of one month, worked out from each student's start date and inactive date.
 * A joining needs an invoice amount. Revenue is the invoice amount in INR at the rate of the day.
 * With a vertical, only that vertical's students and its share of their invoices are counted.
 */
export function liveFigures(all: Customer[], rates: Record<string, number>, mk: string, vertical = ''): MonthFig {
  const f = emptyFig();
  for (const c of all) {
    const rate = rates[c.currency] ?? 0, inv = invoiceOf(c);
    if (monthOf(c.start_date) === mk && inv > 0 && (!vertical || c.verticals?.[vertical] === 'Active')) {
      const sh = verticalShares(c), inr = vertical ? (sh[vertical] ?? 0) * rate : inrOf(inv, c.currency, rates);
      f.joined += 1; f.joined_inr += inr; add(f.j_country, c.country ?? 'Not set', inr);
      if (!vertical) for (const [v, a] of Object.entries(sh)) add(f.j_vertical, v, a * rate); else add(f.j_vertical, vertical, inr);
    }
    if (monthOf(c.inactive_date) === mk) {
      const vs = churnVerticals(c);
      if (vertical && !vs.includes(vertical)) continue;
      const inr = vertical ? (inv / (vs.length || 1)) * rate : inrOf(inv, c.currency, rates);
      f.churned += 1; f.churned_inr += inr; add(f.c_country, c.country ?? 'Not set', inr);
      if (!vertical) for (const v of vs) add(f.c_vertical, v, (inv / vs.length) * rate); else add(f.c_vertical, vertical, inr);
    }
  }
  f.joined_inr = Math.round(f.joined_inr); f.churned_inr = Math.round(f.churned_inr);
  for (const s of [f.j_country, f.j_vertical, f.c_country, f.c_vertical]) for (const k of Object.keys(s)) s[k][1] = Math.round(s[k][1]);
  return f;
}

type Row = { mk: string; joined: number; joined_inr: string; churned: number; churned_inr: string; j_country: Split; j_vertical: Split; c_country: Split; c_vertical: Split; active: number | null };
/** Months saved with the register (or loaded from the earlier joining and churn sheet), keyed YYYY-MM. */
export async function getHistory(): Promise<Map<string, MonthFig>> {
  const rows = await sql<Row[]>`SELECT to_char(month,'YYYY-MM') AS mk, joined, joined_inr, churned, churned_inr, j_country, j_vertical, c_country, c_vertical, active FROM ins_history`;
  return new Map(rows.map((r) => [r.mk, { joined: r.joined, joined_inr: Number(r.joined_inr), churned: r.churned, churned_inr: Number(r.churned_inr), j_country: r.j_country, j_vertical: r.j_vertical, c_country: r.c_country, c_vertical: r.c_vertical, active: r.active, saved: true }]));
}

/** Saves one month's figures with the register, inside the same transaction that closes the month. */
export async function saveHistory(tx: Sql | TransactionSql, month: string, f: MonthFig, source: string) {
  await tx`INSERT INTO ins_history (month, joined, joined_inr, churned, churned_inr, j_country, j_vertical, c_country, c_vertical, active, source)
    VALUES (${month}, ${f.joined}, ${f.joined_inr}, ${f.churned}, ${f.churned_inr}, ${tx.json(f.j_country as never)}, ${tx.json(f.j_vertical as never)}, ${tx.json(f.c_country as never)}, ${tx.json(f.c_vertical as never)}, ${f.active}, ${source})
    ON CONFLICT (month) DO UPDATE SET joined = EXCLUDED.joined, joined_inr = EXCLUDED.joined_inr, churned = EXCLUDED.churned, churned_inr = EXCLUDED.churned_inr,
      j_country = EXCLUDED.j_country, j_vertical = EXCLUDED.j_vertical, c_country = EXCLUDED.c_country, c_vertical = EXCLUDED.c_vertical, active = EXCLUDED.active, source = EXCLUDED.source, saved_at = now()`;
}
