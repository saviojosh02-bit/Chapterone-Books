import Link from 'next/link';
import SectionTabs from '@/components/SectionTabs';
import FilterBar from '@/components/FilterBar';
import BasisToggle from '@/components/BasisToggle';
import TrendChart from '@/components/TrendChart';
import { refData } from '@/lib/metrics';
import { aggregate, basisFigures, processingFees, revenueRows, statusOf, type Agg, type Basis, type RevRow, type Status } from '@/lib/revenue';
import { currentMonth, fyLabel, fyMonths, fyOf, monthLabel, MONTHS_SHORT, quarterMonths } from '@/lib/months';
import { money, pct } from '@/lib/format';
import { intParam, str, type SP } from '@/lib/params';

const QUARTER_NAMES = ['Apr–Jun', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar'];

function StatusPill({ s }: { s: Status }) {
  if (s === 'achieved') return <span className="pill ok">Target achieved</span>;
  if (s === 'missed') return <span className="pill bad">Below target</span>;
  if (s === 'no-target') return <span className="pill grey">No target set</span>;
  return <span className="pill grey">Not entered</span>;
}
const cell = (v: number | null) => (v == null ? <span className="muted">Not entered</span> : money(v));

export default async function Revenue({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cur = fyOf(currentMonth());
  const fy = intParam(sp.fy) ?? cur;
  const basis: Basis = str(sp.basis) === 'cash' ? 'cash' : 'accrual';
  const qSel = [1, 2, 3, 4].includes(Number(str(sp.q))) ? Number(str(sp.q)) : 0;
  const fl = { entityId: intParam(sp.entity), buId: intParam(sp.bu) };

  const [ref, rows, fees] = await Promise.all([refData(), revenueRows(fy, fl), processingFees(fy, fl)]);
  const months = fyMonths(fy);
  const periodMonths = qSel ? quarterMonths(fy, qSel) : months;
  const inPeriod = rows.filter((r) => periodMonths.includes(r.month));
  const slice = (f: (r: RevRow) => boolean) => aggregate(inPeriod.filter(f));
  const periodLabel = qSel ? `Q${qSel} ${fyLabel(fy)} (${QUARTER_NAMES[qSel - 1]})` : fyLabel(fy);

  // headline numbers for the selected period
  const total = aggregate(inPeriod);
  const tf = basisFigures(total, basis);
  const monthAggs = months.map((m) => ({ month: m, agg: aggregate(rows.filter((r) => r.month === m)) }));
  const targetMonths = monthAggs.filter((m) => periodMonths.includes(m.month) && basisFigures(m.agg, basis).target != null);
  const achievedMonths = targetMonths.filter((m) => statusOf(m.agg, basis) === 'achieved').length;
  const feeTotal = periodMonths.reduce((t, m) => t + (fees.get(m) ?? 0), 0);

  // month-wise chart + table
  const chart = monthAggs.map(({ month, agg }) => ({
    label: MONTHS_SHORT[Number(month.slice(5)) - 1],
    Billed: agg.invoices, Cash: agg.cash,
    Target: basis === 'accrual' ? agg.bt : agg.ct,
  }));

  // quarter-wise
  const quarters = [1, 2, 3, 4].map((q) => {
    const ms = quarterMonths(fy, q);
    return { q, agg: aggregate(rows.filter((r) => ms.includes(r.month))) };
  });

  // entity-wise and business-unit-wise (selected period)
  const byEntity = ref.entities.map((e) => ({ id: e.id, name: e.name, agg: slice((r) => r.entity_id === e.id) }));
  const byBu = ref.bus.filter((b) => b.active || inPeriod.some((r) => r.bu_id === b.id))
    .map((b) => ({ id: b.id, name: b.name, agg: slice((r) => r.bu_id === b.id) }));
  const bar = (list: { name: string; agg: Agg }[]) => list.map((x) => ({ label: x.name, Billed: x.agg.invoices, Cash: x.agg.cash }));
  const fyOptions = [cur - 3, cur - 2, cur - 1, cur].filter((y, i, a) => a.indexOf(y) === i);
  const params: Record<string, string | undefined> = { fy: String(fy), entity: str(sp.entity), bu: str(sp.bu), q: qSel ? String(qSel) : undefined };
  const fyHref = (y: number) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(params)) if (v && k !== 'fy' && k !== 'q') p.set(k, v); p.set('fy', String(y)); if (basis === 'cash') p.set('basis', 'cash'); return `/revenue?${p}`; };
  const nothing = rows.length === 0;
  const colName = basis === 'accrual' ? 'Billing' : 'Collection';

  return (
    <>
      <SectionTabs tabs={[{ href: '/revenue', label: 'Dashboard' }, { href: '/revenue/entry', label: 'Monthly entry' }]} />
      <div className="page-head">
        <div><div className="eyebrow">Revenue</div><h1>{periodLabel}</h1>
          <p>Accrual is what was billed in the month. Cash is what was received in the month. Both are shown by month, quarter, entity and business unit.</p></div>
        <div className="toolbar">
          <div className="fy-pick">{fyOptions.map((y) => <Link key={y} href={fyHref(y)} scroll={false} className={y === fy ? 'on' : ''}>{fyLabel(y)}</Link>)}</div>
          <BasisToggle basis={basis} path="/revenue" params={params} />
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <FilterBar filters={[
          { name: 'q', label: 'Period', allLabel: 'Full year', options: [1, 2, 3, 4].map((q) => ({ value: String(q), label: `Q${q} · ${QUARTER_NAMES[q - 1]}` })) },
          { name: 'entity', label: 'Entity', allLabel: 'All entities', options: ref.entities.map((e) => ({ value: String(e.id), label: e.name })) },
          { name: 'bu', label: 'Business unit', allLabel: 'All business units', options: ref.bus.map((b) => ({ value: String(b.id), label: b.name })) },
        ]} />
      </div>

      {nothing && <div className="notice warn">No revenue has been entered for {fyLabel(fy)} yet. <Link href={`/revenue/entry?month=${currentMonth()}`}>Enter this month’s figures</Link>.</div>}

      <div className="grid g4">
        <div className="stat accent"><div className="label">Billed · accrual</div><div className="value">{total.invoices == null ? 'Not entered' : money(total.invoices, { whole: true })}</div>
          <div className="sub">{total.bt != null ? `Target ${money(total.bt, { whole: true })} · ${pct(total.ivt / total.bt)}` : 'Invoices raised in the period'}</div></div>
        <div className="stat accent"><div className="label">Received · cash</div><div className="value">{total.cash == null ? 'Not entered' : money(total.cash, { whole: true })}</div>
          <div className="sub">{total.ct != null ? `Target ${money(total.ct, { whole: true })} · ${pct(total.cvt / total.ct)}` : 'Cash received in the period'}</div></div>
        <div className="stat"><div className="label">Collection rate</div><div className="value">{total.invoices && total.cash != null ? pct(total.cash / total.invoices) : '—'}</div>
          <div className="sub">Cash received ÷ billed</div></div>
        <div className="stat hero"><div className="label">{colName} target</div>
          <div className="value">{targetMonths.length ? `${achievedMonths} of ${targetMonths.length}` : 'No targets'}</div>
          <div className="sub">{targetMonths.length ? `months achieved · ${tf.target != null && tf.target > 0 ? pct(tf.vsTarget / tf.target) : '—'} overall` : 'Add monthly targets in Monthly entry'}</div></div>
      </div>
      <p className="muted small" style={{ marginTop: 10 }}>
        {feeTotal > 0
          ? <>Razorpay and other payment-processing fees booked in Expenses for this period: <strong>{money(feeTotal)}</strong>. Net cash after fees: <strong>{money((total.cash ?? 0) - feeTotal)}</strong>. Revenue figures above stay gross.</>
          : <>Revenue is shown gross. Razorpay charges (3% + 18% GST) are entered in bulk under Expenses → Payment Processing Fees, and show up here as a memo once recorded.</>}
      </p>

      <div className="card section">
        <div className="card-head">
          <div><h2>Month by month · {fyLabel(fy)}</h2><div className="muted small">Billed (accrual) and received (cash) side by side; the dashed line is the {basis === 'accrual' ? 'billing' : 'collection'} target.</div></div>
        </div>
        <TrendChart data={chart} series={[
          { key: 'Billed', name: 'Billed (accrual)', color: '#172F82' },
          { key: 'Cash', name: 'Received (cash)', color: '#00C3FF' },
          { key: 'Target', name: basis === 'accrual' ? 'Billing target' : 'Collection target', color: '#F59E0B', type: 'line' },
        ]} height={290} />
        <div className="table-wrap mt">
          <table>
            <thead><tr><th>Month</th><th className="num">Billed</th><th className="num">Cash received</th><th className="num">Collection rate</th>
              <th className="num">{colName} target</th><th className="num">Variance</th><th className="num">Achieved</th><th>Status</th></tr></thead>
            <tbody>
              {monthAggs.map(({ month, agg }) => {
                const f = basisFigures(agg, basis);
                return (
                  <tr key={month} className={qSel && !periodMonths.includes(month) ? 'muted' : ''}>
                    <td><Link href={`/revenue/entry?month=${month}`}>{monthLabel(month)}</Link></td>
                    <td className="num">{cell(agg.invoices)}</td><td className="num">{cell(agg.cash)}</td>
                    <td className="num">{agg.invoices && agg.cash != null ? pct(agg.cash / agg.invoices) : '—'}</td>
                    <td className="num">{f.target != null ? money(f.target) : '—'}</td>
                    <td className={`num ${f.target != null ? (f.vsTarget - f.target >= 0 ? 'pos' : 'neg') : ''}`}>{f.target != null && f.actual != null ? money(f.vsTarget - f.target) : '—'}</td>
                    <td className="num">{f.target != null && f.target > 0 && f.actual != null ? pct(f.vsTarget / f.target) : '—'}</td>
                    <td><StatusPill s={statusOf(agg, basis)} /></td>
                  </tr>
                );
              })}
              <tr className="total"><td>{qSel ? `Q${qSel} total` : 'Year total'}</td>
                <td className="num">{cell(total.invoices)}</td><td className="num">{cell(total.cash)}</td>
                <td className="num">{total.invoices && total.cash != null ? pct(total.cash / total.invoices) : '—'}</td>
                <td className="num">{tf.target != null ? money(tf.target) : '—'}</td>
                <td className={`num ${tf.target != null ? (tf.vsTarget - tf.target >= 0 ? 'pos' : 'neg') : ''}`}>{tf.target != null && tf.actual != null ? money(tf.vsTarget - tf.target) : '—'}</td>
                <td className="num">{tf.target != null && tf.target > 0 && tf.actual != null ? pct(tf.vsTarget / tf.target) : '—'}</td><td /></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>Quarter by quarter · {fyLabel(fy)}</h2>
        <TrendChart data={quarters.map((x) => ({ label: `Q${x.q} ${QUARTER_NAMES[x.q - 1]}`, Billed: x.agg.invoices, Cash: x.agg.cash }))}
          series={[{ key: 'Billed', name: 'Billed (accrual)', color: '#172F82' }, { key: 'Cash', name: 'Received (cash)', color: '#00C3FF' }]} height={230} />
        <div className="table-wrap mt"><table>
          <thead><tr><th>Quarter</th><th className="num">Billed</th><th className="num">Billing target</th><th>Billing</th><th className="num">Cash received</th><th className="num">Collection target</th><th>Collection</th></tr></thead>
          <tbody>{quarters.map(({ q, agg }) => (
            <tr key={q}><td><Link href={`/revenue?${new URLSearchParams({ ...(basis === 'cash' ? { basis } : {}), fy: String(fy), q: String(q), ...(str(sp.entity) ? { entity: str(sp.entity)! } : {}), ...(str(sp.bu) ? { bu: str(sp.bu)! } : {}) })}`}>Q{q}</Link> <span className="muted small">({QUARTER_NAMES[q - 1]})</span></td>
              <td className="num">{cell(agg.invoices)}</td><td className="num">{agg.bt != null ? money(agg.bt) : '—'}</td><td><StatusPill s={statusOf(agg, 'accrual')} /></td>
              <td className="num">{cell(agg.cash)}</td><td className="num">{agg.ct != null ? money(agg.ct) : '—'}</td><td><StatusPill s={statusOf(agg, 'cash')} /></td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 4 }}>By entity · {periodLabel}</h2>
        <div className="muted small" style={{ marginBottom: 8 }}>Each entity bills and collects separately.</div>
        <TrendChart data={bar(byEntity)} series={[{ key: 'Billed', name: 'Billed (accrual)', color: '#172F82' }, { key: 'Cash', name: 'Received (cash)', color: '#00C3FF' }]} height={220} />
        <Breakdown rows={byEntity} basis={basis} first="Entity" totalBilled={total.invoices} totalCash={total.cash} />
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 4 }}>By business unit · {periodLabel}</h2>
        <div className="muted small" style={{ marginBottom: 8 }}>Chapterone, Connectadot, Artico, Clefverse and Pitone, across both entities.</div>
        <TrendChart data={bar(byBu)} series={[{ key: 'Billed', name: 'Billed (accrual)', color: '#172F82' }, { key: 'Cash', name: 'Received (cash)', color: '#00C3FF' }]} height={240} />
        <Breakdown rows={byBu} basis={basis} first="Business unit" totalBilled={total.invoices} totalCash={total.cash} />
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>Entity × business unit · {periodLabel}</h2>
        <div className="table-wrap"><table>
          <thead>
            <tr><th rowSpan={2}>Business unit</th>{ref.entities.map((e) => <th key={e.id} colSpan={2} className="num" style={{ textAlign: 'center' }}>{e.name}</th>)}<th colSpan={2} className="num" style={{ textAlign: 'center' }}>Total</th></tr>
            <tr>{[...ref.entities, { id: 0, name: '' }].map((e) => <><th key={`b${e.id}`} className="num">Billed</th><th key={`c${e.id}`} className="num">Cash</th></>)}</tr>
          </thead>
          <tbody>{byBu.map((b) => (
            <tr key={b.id}><td>{b.name}</td>
              {ref.entities.map((e) => { const a = aggregate(inPeriod.filter((r) => r.bu_id === b.id && r.entity_id === e.id)); return <><td key={`b${e.id}`} className="num">{cell(a.invoices)}</td><td key={`c${e.id}`} className="num">{cell(a.cash)}</td></>; })}
              <td className="num">{cell(b.agg.invoices)}</td><td className="num">{cell(b.agg.cash)}</td></tr>
          ))}
          <tr className="total"><td>Total</td>
            {ref.entities.map((e) => { const a = aggregate(inPeriod.filter((r) => r.entity_id === e.id)); return <><td key={`b${e.id}`} className="num">{cell(a.invoices)}</td><td key={`c${e.id}`} className="num">{cell(a.cash)}</td></>; })}
            <td className="num">{cell(total.invoices)}</td><td className="num">{cell(total.cash)}</td></tr></tbody>
        </table></div>
      </div>
    </>
  );
}

function Breakdown({ rows, basis, first, totalBilled, totalCash }: { rows: { id: number; name: string; agg: Agg }[]; basis: Basis; first: string; totalBilled: number | null; totalCash: number | null }) {
  return (
    <div className="table-wrap mt"><table>
      <thead><tr><th>{first}</th><th className="num">Billed</th><th className="num">Share</th><th className="num">Cash received</th><th className="num">Share</th><th className="num">Collection rate</th>
        <th className="num">{basis === 'accrual' ? 'Billing' : 'Collection'} target</th><th className="num">Achieved</th><th>Status</th></tr></thead>
      <tbody>{rows.map((r) => {
        const f = basisFigures(r.agg, basis);
        return (
          <tr key={r.id}><td>{r.name}</td>
            <td className="num">{cell(r.agg.invoices)}</td><td className="num">{totalBilled && r.agg.invoices != null ? pct(r.agg.invoices / totalBilled) : '—'}</td>
            <td className="num">{cell(r.agg.cash)}</td><td className="num">{totalCash && r.agg.cash != null ? pct(r.agg.cash / totalCash) : '—'}</td>
            <td className="num">{r.agg.invoices && r.agg.cash != null ? pct(r.agg.cash / r.agg.invoices) : '—'}</td>
            <td className="num">{f.target != null ? money(f.target) : '—'}</td>
            <td className="num">{f.target != null && f.target > 0 && f.actual != null ? pct(f.vsTarget / f.target) : '—'}</td>
            <td><StatusPill s={statusOf(r.agg, basis)} /></td></tr>
        );
      })}</tbody>
    </table></div>
  );
}
