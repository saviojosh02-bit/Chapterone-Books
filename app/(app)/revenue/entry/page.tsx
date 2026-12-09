import SectionTabs from '@/components/SectionTabs';
import { sql } from '@/lib/db';
import MonthPicker from '@/components/MonthPicker';
import RevenueGrid from './RevenueGrid';
import { refData } from '@/lib/metrics';
import { monthLabel } from '@/lib/months';
import { monthParam, type SP } from '@/lib/params';

export default async function RevenueEntry({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const month = monthParam(sp.month);
  const [ref, entries] = await Promise.all([refData(), sql`SELECT * FROM revenue_entries WHERE month = ${month + '-01'}`]);
  const byKey = new Map(entries.map((e) => [`${e.entity_id}-${e.bu_id}`, e]));
  const s = (v: number | null) => (v === null || v === undefined ? '' : String(v));
  const grid = ref.entities.flatMap((en) => ref.bus.filter((b) => b.active || byKey.has(`${en.id}-${b.id}`)).map((b) => {
    const e = byKey.get(`${en.id}-${b.id}`);
    return { entity_id: en.id, entity: en.name, bu_id: b.id, bu: b.name,
      invoices_raised: s(e?.invoices_raised), cash_received: s(e?.cash_received), billing_target: s(e?.billing_target), collection_target: s(e?.collection_target) };
  }));
  return (
    <>
      <SectionTabs tabs={[{ href: '/revenue', label: 'Dashboard' }, { href: '/revenue/entry', label: 'Monthly entry' }]} />
      <div className="page-head">
        <div><div className="eyebrow">Revenue · Monthly entry</div><h1>{monthLabel(month)}</h1>
          <p>For each entity and business unit enter what was <strong>billed</strong> in the month (accrual) and what was <strong>received</strong> in the month (cash). Add a billing and collection target if you set one. Amounts are gross; Razorpay fees are recorded under Expenses.</p></div>
        <MonthPicker month={month} />
      </div>
      <RevenueGrid key={month} month={month} initial={grid} />
    </>
  );
}
