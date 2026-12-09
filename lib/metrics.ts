import 'server-only';
import { sql } from './db';
import type { Period } from './months';

export type Filters = { entityId?: number; buId?: number; deptId?: number; bankAccountId?: number };

function where(fl: Filters, cols: { entity?: string; bu?: string; dept?: string; bank?: string }) {
  return sql`
    ${cols.entity && fl.entityId ? sql`AND ${sql(cols.entity)} = ${fl.entityId}` : sql``}
    ${cols.bu && fl.buId ? sql`AND ${sql(cols.bu)} = ${fl.buId}` : sql``}
    ${cols.dept && fl.deptId ? sql`AND ${sql(cols.dept)} = ${fl.deptId}` : sql``}
    ${cols.bank && fl.bankAccountId ? sql`AND ${sql(cols.bank)} = ${fl.bankAccountId}` : sql``}`;
}

export type Summary = Awaited<ReturnType<typeof summary>>;

/** All headline figures for a period. Filters are applied where they make sense for each figure. */
export async function summary(p: Period, fl: Filters = {}) {
  const pRev = sql`
    SELECT coalesce(sum(invoices_raised),0)::numeric AS invoices,
           coalesce(sum(cash_received),0)::numeric AS cash,
           count(invoices_raised)::int AS invoices_entered,
           count(cash_received)::int AS cash_entered,
           sum(billing_target)::numeric AS billing_target,
           sum(collection_target)::numeric AS collection_target,
           coalesce(sum(invoices_raised) FILTER (WHERE billing_target IS NOT NULL),0)::numeric AS invoices_vs_target,
           coalesce(sum(cash_received) FILTER (WHERE collection_target IS NOT NULL),0)::numeric AS cash_vs_target
    FROM revenue_entries
    WHERE month >= ${p.from} AND month < ${p.to} ${where(fl, { entity: 'entity_id', bu: 'bu_id' })}`;

  const pAcc = sql`
    SELECT coalesce(sum(amount),0)::numeric AS accrued,
           coalesce(sum(amount) FILTER (WHERE source = 'bank'),0)::numeric AS accrued_bank,
           coalesce(sum(amount) FILTER (WHERE source = 'card'),0)::numeric AS accrued_card,
           coalesce(sum(amount) FILTER (WHERE source = 'accrual'),0)::numeric AS accrued_recorded
    FROM v_accrual_lines
    WHERE accrual_month >= ${p.from} AND accrual_month < ${p.to}
      ${where(fl, { entity: 'entity_id', bu: 'bu_id', dept: 'department_id' })}`;

  const pCash = sql`
    SELECT coalesce(sum(amount),0)::numeric AS paid FROM v_cash_paid_lines
    WHERE paid_date >= ${p.from} AND paid_date < ${p.to}
      ${where(fl, { entity: 'entity_id', bu: 'bu_id', dept: 'department_id', bank: 'bank_account_id' })}`;

  const pDep = sql`
    SELECT coalesce(sum(bt.amount),0)::numeric AS deposits,
           coalesce(sum(bt.amount) FILTER (WHERE bt.category='operating_income'),0)::numeric AS operating_income,
           coalesce(sum(bt.amount) FILTER (WHERE bt.category IS NULL),0)::numeric AS unclassified,
           count(*) FILTER (WHERE bt.category IS NULL)::int AS unclassified_count
    FROM bank_transactions bt JOIN bank_accounts ba ON ba.id = bt.bank_account_id
    WHERE bt.amount > 0 AND bt.txn_date >= ${p.from} AND bt.txn_date < ${p.to}
      ${where(fl, { entity: 'ba.entity_id', bank: 'bt.bank_account_id' })}`;

  const pWd = sql`
    SELECT coalesce(sum(outflow),0)::numeric AS outflow, coalesce(sum(operating),0)::numeric AS operating,
           coalesce(sum(non_operating),0)::numeric AS non_operating, coalesce(sum(internal_transfer),0)::numeric AS internal_transfer,
           coalesce(sum(unmapped),0)::numeric AS unmapped,
           count(*) FILTER (WHERE category IS NULL)::int AS unmapped_count,
           count(*) FILTER (WHERE category = 'card_settlement' AND unmapped > 0.004)::int AS settlement_open_count
    FROM v_withdrawal_split
    WHERE txn_date >= ${p.from} AND txn_date < ${p.to} ${where(fl, { entity: 'entity_id', bank: 'bank_account_id' })}`;

  const pCard = sql`
    SELECT coalesce(sum(CASE WHEN ct.txn_type='purchase' THEN ct.amount END),0)::numeric AS purchases,
           coalesce(sum(CASE WHEN ct.txn_type='refund' THEN ct.amount END),0)::numeric AS refunds,
           coalesce(sum(CASE WHEN ct.txn_type='payment' THEN ct.amount END),0)::numeric AS payments,
           coalesce(sum(CASE WHEN ct.category IS NULL AND ct.txn_type='purchase' THEN ct.amount
                             WHEN ct.category IS NULL AND ct.txn_type='refund' THEN -ct.amount END),0)::numeric AS card_unmapped,
           count(*) FILTER (WHERE ct.category IS NULL AND ct.txn_type <> 'payment')::int AS card_unmapped_count
    FROM card_transactions ct JOIN card_accounts ca ON ca.id = ct.card_account_id
    WHERE ct.txn_date >= ${p.from} AND ct.txn_date < ${p.to} ${where(fl, { entity: 'ca.entity_id' })}`;

  // Each aggregate returns one row, so joining them cannot multiply the amounts.
  const [row] = await sql`
    SELECT rev.*, acc.*, cash.*, dep.*, wd.*, card.*
    FROM (${pRev}) AS rev
    CROSS JOIN (${pAcc}) AS acc
    CROSS JOIN (${pCash}) AS cash
    CROSS JOIN (${pDep}) AS dep
    CROSS JOIN (${pWd}) AS wd
    CROSS JOIN (${pCard}) AS card`;

  return {
    invoices: row.invoices as number, cash: row.cash as number,
    invoicesEntered: row.invoices_entered as number, cashEntered: row.cash_entered as number,
    billingTarget: row.billing_target as number | null, collectionTarget: row.collection_target as number | null,
    invoicesVsTarget: row.invoices_vs_target as number, cashVsTarget: row.cash_vs_target as number,
    accrued: row.accrued as number, accruedBank: row.accrued_bank as number,
    accruedCard: row.accrued_card as number, accruedRecorded: row.accrued_recorded as number,
    cashPaid: row.paid as number,
    deposits: row.deposits as number, bankOperatingIncome: row.operating_income as number,
    depositsUnclassified: row.unclassified as number, depositsUnclassifiedCount: row.unclassified_count as number,
    outflow: row.outflow as number, wdOperating: row.operating as number, wdNonOperating: row.non_operating as number,
    wdInternal: row.internal_transfer as number, wdUnmapped: row.unmapped as number,
    cardPurchases: row.purchases as number, cardRefunds: row.refunds as number, cardPayments: row.payments as number,
    cardUnmapped: row.card_unmapped as number,
    unmappedAmount: (row.unmapped as number) + (row.card_unmapped as number),
    awaitingCount: (row.unmapped_count as number) + (row.card_unmapped_count as number) + (row.settlement_open_count as number),
    awaitingBank: row.unmapped_count as number, awaitingCard: row.card_unmapped_count as number,
    settlementsOpen: row.settlement_open_count as number,
  };
}

/** Accrued + cash paid grouped by a dimension. */
export async function expenseBreakdown(p: Period, fl: Filters, dim: 'bu' | 'category' | 'department') {
  const col = dim === 'bu' ? 'bu_id' : dim === 'category' ? 'category_id' : 'department_id';
  const table = dim === 'bu' ? 'business_units' : dim === 'category' ? 'expense_categories' : 'departments';
  return sql<{ id: number | null; name: string; accrued: number; paid: number }[]>`
    WITH a AS (
      SELECT ${sql(col)} AS id, sum(amount) AS amt FROM v_accrual_lines
      WHERE accrual_month >= ${p.from} AND accrual_month < ${p.to} ${where(fl, { entity: 'entity_id', bu: 'bu_id', dept: 'department_id' })}
      GROUP BY 1),
    c AS (
      SELECT ${sql(col)} AS id, sum(amount) AS amt FROM v_cash_paid_lines
      WHERE paid_date >= ${p.from} AND paid_date < ${p.to} ${where(fl, { entity: 'entity_id', bu: 'bu_id', dept: 'department_id', bank: 'bank_account_id' })}
      GROUP BY 1)
    SELECT coalesce(a.id, c.id) AS id, coalesce(t.name, 'Unassigned') AS name,
           coalesce(a.amt,0)::numeric AS accrued, coalesce(c.amt,0)::numeric AS paid
    FROM a FULL JOIN c ON coalesce(a.id, -1) = coalesce(c.id, -1)
    LEFT JOIN ${sql(table)} t ON t.id = coalesce(a.id, c.id)
    ORDER BY coalesce(a.amt,0) DESC, name`;
}

/** Revenue grouped by BU (or entity). */
export async function revenueBreakdown(p: Period, fl: Filters, dim: 'bu' | 'entity') {
  const col = dim === 'bu' ? 'bu_id' : 'entity_id';
  const table = dim === 'bu' ? 'business_units' : 'entities';
  return sql<{ id: number; name: string; invoices: number; cash: number; billing_target: number | null; collection_target: number | null; invoices_vs_target: number; cash_vs_target: number }[]>`
    SELECT t.id, t.name,
      coalesce(sum(r.invoices_raised),0)::numeric AS invoices, coalesce(sum(r.cash_received),0)::numeric AS cash,
      sum(r.billing_target)::numeric AS billing_target, sum(r.collection_target)::numeric AS collection_target,
      coalesce(sum(r.invoices_raised) FILTER (WHERE r.billing_target IS NOT NULL),0)::numeric AS invoices_vs_target,
      coalesce(sum(r.cash_received) FILTER (WHERE r.collection_target IS NOT NULL),0)::numeric AS cash_vs_target
    FROM ${sql(table)} t
    LEFT JOIN revenue_entries r ON r.${sql(col)} = t.id AND r.month >= ${p.from} AND r.month < ${p.to}
      ${where(fl, { entity: 'r.entity_id', bu: 'r.bu_id' })}
    ${dim === 'bu' ? sql`WHERE t.active OR r.id IS NOT NULL` : sql``}
    GROUP BY t.id, t.name, t.sort ORDER BY t.sort, t.name`;
}

/** Month-by-month series for a list of months. */
export async function monthlySeries(months: string[], fl: Filters = {}) {
  const from = `${months[0]}-01`;
  const last = months[months.length - 1];
  const [y, m] = last.split('-').map(Number);
  const to = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const rows = await sql<{ month: string; invoices: number | null; cash: number | null; accrued: number | null; paid: number | null; deposits: number | null; outflow: number | null; billing_target: number | null; collection_target: number | null; inv_vt: number | null; cash_vt: number | null }[]>`
    WITH m AS (SELECT generate_series(${from}::date, (${to}::date - interval '1 month')::date, interval '1 month')::date AS month),
    r AS (SELECT month, sum(invoices_raised) inv, sum(cash_received) cash, sum(billing_target) bt, sum(collection_target) ct,
                 coalesce(sum(invoices_raised) FILTER (WHERE billing_target IS NOT NULL),0) ivt, coalesce(sum(cash_received) FILTER (WHERE collection_target IS NOT NULL),0) cvt
          FROM revenue_entries WHERE month >= ${from} AND month < ${to} ${where(fl, { entity: 'entity_id', bu: 'bu_id' })} GROUP BY 1),
    a AS (SELECT accrual_month AS month, sum(amount) amt FROM v_accrual_lines
          WHERE accrual_month >= ${from} AND accrual_month < ${to} ${where(fl, { entity: 'entity_id', bu: 'bu_id', dept: 'department_id' })} GROUP BY 1),
    c AS (SELECT date_trunc('month', paid_date)::date AS month, sum(amount) amt FROM v_cash_paid_lines
          WHERE paid_date >= ${from} AND paid_date < ${to} ${where(fl, { entity: 'entity_id', bu: 'bu_id', dept: 'department_id', bank: 'bank_account_id' })} GROUP BY 1),
    b AS (SELECT date_trunc('month', bt.txn_date)::date AS month,
                 sum(bt.amount) FILTER (WHERE bt.amount > 0) dep, -sum(bt.amount) FILTER (WHERE bt.amount < 0) outf
          FROM bank_transactions bt JOIN bank_accounts ba ON ba.id = bt.bank_account_id
          WHERE bt.txn_date >= ${from} AND bt.txn_date < ${to} ${where(fl, { entity: 'ba.entity_id', bank: 'bt.bank_account_id' })} GROUP BY 1)
    SELECT to_char(m.month,'YYYY-MM') AS month, r.inv::numeric AS invoices, r.cash::numeric AS cash,
           r.bt::numeric AS billing_target, r.ct::numeric AS collection_target, r.ivt::numeric AS inv_vt, r.cvt::numeric AS cash_vt,
           a.amt::numeric AS accrued, c.amt::numeric AS paid, b.dep::numeric AS deposits, b.outf::numeric AS outflow
    FROM m LEFT JOIN r USING (month) LEFT JOIN a USING (month) LEFT JOIN c USING (month) LEFT JOIN b USING (month)
    ORDER BY m.month`;
  return rows;
}

export async function refData() {
  const [entities, bus, departments, categories, bankAccounts, cardAccounts] = await Promise.all([
    sql<{ id: number; name: string; short_name: string }[]>`SELECT id, name, short_name FROM entities ORDER BY sort, name`,
    sql<{ id: number; name: string; active: boolean }[]>`SELECT id, name, active FROM business_units ORDER BY sort, name`,
    sql<{ id: number; name: string; active: boolean }[]>`SELECT id, name, active FROM departments ORDER BY sort, name`,
    sql<{ id: number; name: string; active: boolean }[]>`SELECT id, name, active FROM expense_categories ORDER BY sort, name`,
    sql<{ id: number; name: string; bank: string; last4: string; entity_id: number; active: boolean }[]>`SELECT * FROM bank_accounts ORDER BY name`,
    sql<{ id: number; name: string; issuer: string; last4: string; entity_id: number; active: boolean }[]>`SELECT * FROM card_accounts ORDER BY name`,
  ]);
  return { entities, bus, departments, categories, bankAccounts, cardAccounts };
}
export type RefData = Awaited<ReturnType<typeof refData>>;
