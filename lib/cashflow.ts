import { sql } from './db';
import { addMonths, currentMonth } from './months';
import { rzMonthly } from './razorpay';

export type CfMonth = {
  m: string; dep: number; rz: number; rzN: number; direct: number; directN: number; fee: number; non: number; pend: number;
  pay: { n: number; gross: number; ref: number } | null;
  invL: number | null; cashL: number | null; invS: number | null; cashS: number | null;
};
export const CF_FIRST = '2026-04';

/** Cash flow by month: bank deposits split into Razorpay (matched by UTR), fee receipts and non-revenue (both mapped in Banking), plus Zoho invoices and cash per account. */
export async function cashFlow(): Promise<{ months: CfMonth[]; ents: { llp: number | null; sole: number | null } }> {
  const [bank, ents, rev, rz] = await Promise.all([
    sql<{ m: string; dep: number; rz: number; rzn: number; direct: number; dn: number; fee: number; non: number }[]>`
      SELECT to_char(b.d, 'YYYY-MM') AS m, sum(b.dep) AS dep,
        coalesce(sum(b.dep) FILTER (WHERE b.p ILIKE '%razorpay%'), 0) AS rz, count(*) FILTER (WHERE b.p ILIKE '%razorpay%')::int AS rzn,
        coalesce(sum(b.dep) FILTER (WHERE b.p NOT ILIKE '%razorpay%'), 0) AS direct, count(*) FILTER (WHERE b.p NOT ILIKE '%razorpay%')::int AS dn,
        coalesce(sum(b.dep) FILTER (WHERE b.p NOT ILIKE '%razorpay%' AND k.data->>'cls' = 'dep' AND k.data->>'dk' = 'fee'), 0) AS fee,
        coalesce(sum(b.dep) FILTER (WHERE b.p NOT ILIKE '%razorpay%' AND k.data->>'cls' = 'dep' AND k.data->>'dk' <> 'fee'), 0) AS non
      FROM fin_bank b LEFT JOIN fin_bank_map k ON k.bank_id = b.id
      WHERE b.dep > 0 AND b.d >= ${`${CF_FIRST}-01`} GROUP BY 1`,
    sql<{ id: number; name: string; short_name: string }[]>`SELECT id, name, short_name FROM entities ORDER BY sort, name`,
    sql<{ m: string; e: number; inv: number | null; cash: number | null }[]>`
      SELECT to_char(r.month, 'YYYY-MM') AS m, r.entity_id AS e, sum(r.invoices_raised) AS inv, sum(r.cash_received) AS cash
      FROM revenue_entries r JOIN business_units bu ON bu.id = r.bu_id AND bu.earns_revenue
      WHERE r.month >= ${`${CF_FIRST}-01`} GROUP BY 1, 2`,
    rzMonthly(),
  ]);
  const llp = ents.find((e) => /llp/i.test(`${e.short_name} ${e.name}`))?.id ?? null;
  const sole = ents.find((e) => e.id !== llp)?.id ?? null;
  const bm = new Map(bank.map((x) => [x.m, x]));
  const rm = new Map(rz.map((x) => [x.m, x]));
  const out: CfMonth[] = [];
  for (let m = CF_FIRST; m <= currentMonth(); m = addMonths(m, 1)) {
    const b = bm.get(m), r = rm.get(m);
    const rv = (e: number | null) => rev.find((x) => x.m === m && x.e === e);
    out.push({
      m, dep: b?.dep ?? 0, rz: b?.rz ?? 0, rzN: b?.rzn ?? 0, direct: b?.direct ?? 0, directN: b?.dn ?? 0, fee: b?.fee ?? 0, non: b?.non ?? 0,
      pend: (b?.direct ?? 0) - (b?.fee ?? 0) - (b?.non ?? 0),
      pay: r && r.n > 0 ? { n: r.n, gross: r.gross, ref: r.ref } : null,
      invL: rv(llp)?.inv ?? null, cashL: rv(llp)?.cash ?? null, invS: rv(sole)?.inv ?? null, cashS: rv(sole)?.cash ?? null,
    });
  }
  return { months: out, ents: { llp, sole } };
}
