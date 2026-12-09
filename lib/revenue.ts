import { sql } from './db';

export type RevRow = { month: string; entity_id: number; bu_id: number; invoices: number | null; cash: number | null; bt: number | null; ct: number | null };
export type Agg = { invoices: number | null; cash: number | null; bt: number | null; ct: number | null; ivt: number; cvt: number };
export type Basis = 'accrual' | 'cash';
export type Status = 'achieved' | 'missed' | 'no-target' | 'not-entered';

/** Every revenue entry in a financial year (Apr-Mar), optionally for one entity / business unit. One query feeds the whole dashboard. */
export async function revenueRows(fy: number, fl: { entityId?: number; buId?: number }) {
  const from = `${fy}-04-01`, to = `${fy + 1}-04-01`;
  return sql<RevRow[]>`
    SELECT to_char(month, 'YYYY-MM') AS month, entity_id, bu_id,
           invoices_raised AS invoices, cash_received AS cash, billing_target AS bt, collection_target AS ct
    FROM revenue_entries
    WHERE month >= ${from} AND month < ${to}
      ${fl.entityId ? sql`AND entity_id = ${fl.entityId}` : sql``}
      ${fl.buId ? sql`AND bu_id = ${fl.buId}` : sql``}`;
}

/** Payment-processing fees (Razorpay) booked in Expenses, per month, shown on Revenue only as a memo. */
export async function processingFees(fy: number, fl: { entityId?: number; buId?: number }) {
  const from = `${fy}-04-01`, to = `${fy + 1}-04-01`;
  const rows = await sql<{ month: string; amount: number }[]>`
    SELECT to_char(l.accrual_month, 'YYYY-MM') AS month, sum(l.amount)::numeric AS amount
    FROM v_accrual_lines l JOIN expense_categories c ON c.id = l.category_id
    WHERE c.name = 'Payment Processing Fees' AND l.accrual_month >= ${from} AND l.accrual_month < ${to}
      ${fl.entityId ? sql`AND l.entity_id = ${fl.entityId}` : sql``}
      ${fl.buId ? sql`AND l.bu_id = ${fl.buId}` : sql``}
    GROUP BY 1`;
  return new Map(rows.map((r) => [r.month, r.amount]));
}

const sumOrNull = (xs: (number | null)[]) => (xs.some((x) => x != null) ? xs.reduce<number>((t, x) => t + (x ?? 0), 0) : null);

/** Totals for any slice of rows. Blank stays blank (null), a typed 0 counts as entered. */
export function aggregate(rows: RevRow[]): Agg {
  return {
    invoices: sumOrNull(rows.map((r) => r.invoices)),
    cash: sumOrNull(rows.map((r) => r.cash)),
    bt: sumOrNull(rows.map((r) => r.bt)),
    ct: sumOrNull(rows.map((r) => r.ct)),
    // only rows that carry a target take part in "achieved?", so a part-targeted month is compared like for like
    ivt: rows.reduce((t, r) => t + (r.bt != null ? (r.invoices ?? 0) : 0), 0),
    cvt: rows.reduce((t, r) => t + (r.ct != null ? (r.cash ?? 0) : 0), 0),
  };
}

export function basisFigures(a: Agg, basis: Basis) {
  return basis === 'accrual'
    ? { actual: a.invoices, target: a.bt, vsTarget: a.ivt }
    : { actual: a.cash, target: a.ct, vsTarget: a.cvt };
}

export function statusOf(a: Agg, basis: Basis): Status {
  const f = basisFigures(a, basis);
  if (f.actual == null) return 'not-entered';
  if (f.target == null) return 'no-target';
  return f.vsTarget >= f.target ? 'achieved' : 'missed';
}
