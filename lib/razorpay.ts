import { sql } from './db';
import { addMonths, currentMonth } from './months';

export type RzMonth = { m: string; n: number; gross: number; fee: number; gst: number; ref: number; sn: number; sett: number };
export type RzStatus = {
  m: string; sn: number; sAmt: number; matched: number; bn: number; bAmt: number; rz: boolean; bank: boolean;
  st: 'ok' | 'check' | 'bank' | 'rz' | 'none'; due: string; late: boolean;
};

/** One row per month: the history for Mar 2025 to Mar 2026, then whatever has been uploaded. */
export async function rzMonthly(): Promise<RzMonth[]> {
  return sql<RzMonth[]>`
    WITH pay AS (
      SELECT month, count(*) FILTER (WHERE kind = 'payment')::int AS n,
             coalesce(sum(amount) FILTER (WHERE kind = 'payment'), 0) AS gross,
             coalesce(sum(fee) FILTER (WHERE kind = 'payment'), 0) AS fee,
             coalesce(sum(gst) FILTER (WHERE kind = 'payment'), 0) AS gst,
             coalesce(sum(amount) FILTER (WHERE kind = 'refund'), 0) AS ref
      FROM rz_payments WHERE month NOT IN (SELECT month FROM rz_history) GROUP BY month),
    st AS (
      SELECT month, count(*)::int AS sn, sum(amount) AS sett
      FROM rz_settlements WHERE month NOT IN (SELECT month FROM rz_history) GROUP BY month),
    live AS (
      SELECT coalesce(pay.month, st.month) AS month, coalesce(n, 0) AS n, coalesce(gross, 0) AS gross, coalesce(fee, 0) AS fee,
             coalesce(gst, 0) AS gst, coalesce(ref, 0) AS ref, coalesce(sn, 0) AS sn, coalesce(sett, 0) AS sett
      FROM pay FULL JOIN st ON st.month = pay.month)
    SELECT to_char(month, 'YYYY-MM') AS m, payments AS n, gross, fee, gst, refunds AS ref, setl_n AS sn, setl_amt AS sett FROM rz_history
    UNION ALL
    SELECT to_char(month, 'YYYY-MM'), n, gross, fee, gst, ref, sn, sett FROM live
    ORDER BY 1`;
}

const dueOf = (m: string) => `${addMonths(m, 1)}-05`;
const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

/**
 * Month by month: is the Razorpay report in, is the bank statement in, and do the settlements match the bank credits?
 * A settlement matches a bank credit when the Razorpay UTR is in the statement line and the amount is the same.
 * Months from Apr 2026 up to last month are expected; each is due by the 5th of the next month.
 */
export async function rzStatuses(): Promise<RzStatus[]> {
  const first = '2026-04', last = addMonths(currentMonth(), -1);
  if (last < first) return [];
  const [s, b, any] = await Promise.all([
    sql<{ m: string; n: number; amt: number; matched: number; pay: number }[]>`
      SELECT to_char(s.month, 'YYYY-MM') AS m, count(*)::int AS n, coalesce(sum(s.amount), 0) AS amt,
             count(*) FILTER (WHERE s.utr <> '' AND EXISTS (SELECT 1 FROM fin_bank f WHERE f.dep > 0 AND position(s.utr in f.p) > 0 AND abs(f.dep - s.amount) < 0.01))::int AS matched,
             (SELECT count(*)::int FROM rz_payments p WHERE p.month = s.month) AS pay
      FROM rz_settlements s GROUP BY s.month`,
    sql<{ m: string; n: number; amt: number }[]>`
      SELECT to_char(d, 'YYYY-MM') AS m, count(*)::int AS n, coalesce(sum(dep), 0) AS amt FROM fin_bank WHERE dep > 0 AND p ILIKE '%razorpay%' GROUP BY 1`,
    sql<{ m: string }[]>`SELECT DISTINCT to_char(d, 'YYYY-MM') AS m FROM fin_bank`,
  ]);
  const sm = new Map(s.map((x) => [x.m, x])), bm = new Map(b.map((x) => [x.m, x])), am = new Set(any.map((x) => x.m));
  const pm = new Set((await sql<{ m: string }[]>`SELECT DISTINCT to_char(month, 'YYYY-MM') AS m FROM rz_payments`).map((x) => x.m));
  const today = todayIst();
  const out: RzStatus[] = [];
  for (let m = first; m <= last; m = addMonths(m, 1)) {
    const x = sm.get(m), y = bm.get(m);
    const rz = !!x || pm.has(m), bank = am.has(m);
    const sn = x?.n ?? 0, matched = x?.matched ?? 0, bn = y?.n ?? 0;
    const st: RzStatus['st'] = rz && bank ? (matched === sn && bn === sn ? 'ok' : 'check') : rz ? 'bank' : bank ? 'rz' : 'none';
    const due = dueOf(m);
    out.push({ m, sn, sAmt: x?.amt ?? 0, matched, bn, bAmt: y?.amt ?? 0, rz, bank, st, due, late: st !== 'ok' && due < today });
  }
  return out;
}

/** Fee lines for the Expenses workspace: one per month from Apr 2026, booked once, deducted at source. fee includes GST. */
export async function rzExpenseLines() {
  return sql<{ m: string; fee: number; gst: number }[]>`
    SELECT m, fee, gst FROM (
      SELECT to_char(month, 'YYYY-MM') AS m, sum(fee) AS fee, sum(gst) AS gst FROM rz_payments
      WHERE kind = 'payment' AND month >= '2026-04-01' AND month NOT IN (SELECT month FROM rz_history) GROUP BY month) t
    WHERE fee > 0 ORDER BY m`;
}
