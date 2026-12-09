import { sql } from '@/lib/db';
import { currentMonth, fyOf } from '@/lib/months';
import { intParam, type SP } from '@/lib/params';
import RevenueDashboard from './RevenueDashboard';
import RevenueEntry from './RevenueEntry';

export default async function Revenue({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cur = fyOf(currentMonth());
  const fy = intParam(sp.fy) ?? cur;
  // the selected year plus the year before it, so growth can be compared like for like
  const [entities, bus, rows] = await Promise.all([
    sql<{ id: number; name: string; short_name: string }[]>`SELECT id, name, short_name FROM entities ORDER BY sort, name`,
    sql<{ id: number; name: string }[]>`SELECT id, name FROM business_units WHERE earns_revenue AND active ORDER BY sort, name`,
    sql<{ m: string; e: number; b: number; inv: number | null; cash: number | null }[]>`
      SELECT to_char(r.month, 'YYYY-MM') AS m, r.entity_id AS e, r.bu_id AS b, r.invoices_raised AS inv, r.cash_received AS cash
      FROM revenue_entries r JOIN business_units bu ON bu.id = r.bu_id AND bu.earns_revenue
      WHERE r.month >= ${`${fy - 1}-04-01`} AND r.month < ${`${fy + 1}-04-01`}
        AND (r.invoices_raised IS NOT NULL OR r.cash_received IS NOT NULL)`,
  ]);
  const fyOptions = Array.from({ length: Math.max(cur - 2023, 2) }, (_, i) => cur - i).filter((y) => y >= 2024).sort();
  if (!fyOptions.includes(fy)) fyOptions.push(fy);
  return (
    <>
      <RevenueDashboard key={fy} fy={fy} fyOptions={fyOptions.sort()} entities={entities} bus={bus} rows={[...rows]} />
      <RevenueEntry entities={entities} bus={bus} defaultMonth={currentMonth()} fyOptions={fyOptions} />
    </>
  );
}
