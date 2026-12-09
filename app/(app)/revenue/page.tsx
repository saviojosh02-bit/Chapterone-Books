import SectionTabs from '@/components/SectionTabs';
import Link from 'next/link';
import { sql } from '@/lib/db';
import MonthPicker from '@/components/MonthPicker';
import FilterBar from '@/components/FilterBar';
import TrendChart from '@/components/TrendChart';
import RevenueGrid from './RevenueGrid';
import { monthlySeries, refData, revenueBreakdown } from '@/lib/metrics';
import { fyLabel, fyMonths, fyOf, monthLabel, MONTHS_SHORT, periodFrom } from '@/lib/months';
import { money, pct } from '@/lib/format';
import { intParam, monthParam, type SP } from '@/lib/params';
import { TargetCells } from '@/lib/table';

export default async function Revenue({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const month = monthParam(sp.month);
  const fl = { entityId: intParam(sp.entity), buId: intParam(sp.bu) };
  const ref = await refData();
  const entries = await sql`SELECT * FROM revenue_entries WHERE month = ${month + '-01'}`;
  const byKey = new Map(entries.map((e) => [`${e.entity_id}-${e.bu_id}`, e]));
  const s = (v: number | null) => (v === null || v === undefined ? '' : String(v));
  const grid = ref.entities.flatMap((en) => ref.bus.filter((b) => b.active || byKey.has(`${en.id}-${b.id}`)).map((b) => {
    const e = byKey.get(`${en.id}-${b.id}`);
    return { entity_id: en.id, entity: en.name, bu_id: b.id, bu: b.name,
      invoices_raised: s(e?.invoices_raised), cash_received: s(e?.cash_received), billing_target: s(e?.billing_target), collection_target: s(e?.collection_target) };
  }));

  const fy = fyOf(month);
  const months = fyMonths(fy);
  const series = await monthlySeries(months, fl);
  const chart = series.map((r) => ({ label: MONTHS_SHORT[Number(r.month.slice(5)) - 1], Invoices: r.invoices, Cash: r.cash, 'Billing target': r.billing_target, 'Collection target': r.collection_target }));
  const quarters = [1, 2, 3, 4].map((q) => {
    const rs = series.slice((q - 1) * 3, q * 3);
    const sum = (k: 'invoices' | 'cash' | 'billing_target' | 'collection_target' | 'inv_vt' | 'cash_vt') => rs.some((r) => r[k] != null) ? rs.reduce((t, r) => t + (r[k] ?? 0), 0) : null;
    return { q, invoices: sum('invoices'), cash: sum('cash'), bt: sum('billing_target'), ct: sum('collection_target'), ivt: sum('inv_vt') ?? 0, cvt: sum('cash_vt') ?? 0 };
  });
  const monthBU = await revenueBreakdown(periodFrom({ month }), fl, 'bu');
  const fyBU = await revenueBreakdown(periodFrom({ fy }), fl, 'bu');
  const fyEntity = await revenueBreakdown(periodFrom({ fy }), fl, 'entity');
  const fyTot = fyEntity.reduce((t, r) => t + r.invoices, 0);
  const fyCash = fyEntity.reduce((t, r) => t + r.cash, 0);

  return (
    <>
      <SectionTabs tabs={[{ href: '/revenue', label: 'Revenue' }, { href: '/expenses', label: 'Expenses' }]} />
      <div className="page-head">
        <div><div className="eyebrow">Revenue</div><h1>{monthLabel(month)}</h1><p>Monthly totals entered by finance, one record per entity and business unit. Statement imports never change these figures.</p></div>
        <MonthPicker month={month} />
      </div>

      <RevenueGrid key={month + JSON.stringify(grid)} month={month} initial={grid} />

      <div className="card section">
        <div className="card-head">
          <div><h2>Trend · {fyLabel(fy)}</h2><div className="muted small">Invoices raised and cash received by month, with targets where set.</div></div>
          <FilterBar filters={[
            { name: 'entity', label: 'Entity', allLabel: 'All entities', options: ref.entities.map((e) => ({ value: String(e.id), label: e.name })) },
            { name: 'bu', label: 'Business unit', allLabel: 'All business units', options: ref.bus.map((b) => ({ value: String(b.id), label: b.name })) },
          ]} />
        </div>
        <TrendChart data={chart} series={[
          { key: 'Invoices', name: 'Invoices raised', color: '#172F82' },
          { key: 'Cash', name: 'Cash received', color: '#00C3FF' },
          { key: 'Billing target', name: 'Billing target', color: '#172F82', type: 'line' },
          { key: 'Collection target', name: 'Collection target', color: '#00a0d2', type: 'line' },
        ]} />
        <div className="table-wrap mt">
          <table>
            <thead><tr><th>Month</th><th className="num">Invoices</th><th className="num">Billing target</th><th className="num">Variance</th><th className="num">Achieved</th><th className="num">Cash received</th><th className="num">Collection target</th><th className="num">Variance</th><th className="num">Achieved</th><th className="num">Collection rate</th></tr></thead>
            <tbody>
              {series.map((r) => (
                <tr key={r.month}>
                  <td><Link href={`/revenue?month=${r.month}`}>{monthLabel(r.month)}</Link></td>
                  {r.invoices == null ? <><td className="num muted">Not entered</td><td className="num">{r.billing_target != null ? money(r.billing_target) : '—'}</td><td className="num">—</td><td className="num">—</td></> : <TargetCells actual={r.invoices} target={r.billing_target} actualVsTarget={r.inv_vt ?? 0} />}
                  {r.cash == null ? <><td className="num muted">Not entered</td><td className="num">{r.collection_target != null ? money(r.collection_target) : '—'}</td><td className="num">—</td><td className="num">—</td></> : <TargetCells actual={r.cash} target={r.collection_target} actualVsTarget={r.cash_vt ?? 0} />}
                  <td className="num">{r.invoices && r.cash != null ? pct(r.cash / r.invoices) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt" style={{ marginBottom: 8 }}>Quarterly</h3>
        <table>
          <thead><tr><th>Quarter</th><th className="num">Invoices</th><th className="num">Billing target</th><th className="num">Variance</th><th className="num">Achieved</th><th className="num">Cash received</th><th className="num">Collection target</th><th className="num">Variance</th><th className="num">Achieved</th></tr></thead>
          <tbody>
            {quarters.map((q) => (
              <tr key={q.q}><td>Q{q.q} <span className="muted small">({['Apr–Jun', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar'][q.q - 1]})</span></td>
                {q.invoices == null ? <><td className="num muted">Not entered</td><td className="num">{q.bt != null ? money(q.bt) : '—'}</td><td className="num">—</td><td className="num">—</td></> : <TargetCells actual={q.invoices} target={q.bt} actualVsTarget={q.ivt} />}
                {q.cash == null ? <><td className="num muted">Not entered</td><td className="num">{q.ct != null ? money(q.ct) : '—'}</td><td className="num">—</td><td className="num">—</td></> : <TargetCells actual={q.cash} target={q.ct} actualVsTarget={q.cvt} />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid g2 section">
        <div className="card">
          <h2 style={{ marginBottom: 10 }}>By business unit · {monthLabel(month)}</h2>
          <BuTable rows={monthBU} />
        </div>
        <div className="card">
          <h2 style={{ marginBottom: 10 }}>By business unit · {fyLabel(fy)}</h2>
          <BuTable rows={fyBU} />
        </div>
      </div>
      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>By entity · {fyLabel(fy)}</h2>
        <table>
          <thead><tr><th>Entity</th><th className="num">Invoices</th><th className="num">Share</th><th className="num">Cash received</th><th className="num">Share</th><th className="num">Collection rate</th></tr></thead>
          <tbody>{fyEntity.map((r) => (
            <tr key={r.id}><td>{r.name}</td><td className="num">{money(r.invoices)}</td><td className="num">{fyTot ? pct(r.invoices / fyTot) : '—'}</td>
              <td className="num">{money(r.cash)}</td><td className="num">{fyCash ? pct(r.cash / fyCash) : '—'}</td><td className="num">{r.invoices ? pct(r.cash / r.invoices) : '—'}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

function BuTable({ rows }: { rows: Awaited<ReturnType<typeof revenueBreakdown>> }) {
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>Business unit</th><th className="num">Invoices</th><th className="num">Billing %</th><th className="num">Cash</th><th className="num">Collection %</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}><td>{r.name}</td><td className="num">{money(r.invoices)}</td>
          <td className="num">{r.billing_target ? pct(r.invoices_vs_target / r.billing_target) : '—'}</td>
          <td className="num">{money(r.cash)}</td>
          <td className="num">{r.collection_target ? pct(r.cash_vs_target / r.collection_target) : '—'}</td></tr>
      ))}</tbody>
    </table></div>
  );
}
