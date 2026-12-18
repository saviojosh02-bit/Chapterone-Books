import Link from 'next/link';
import FilterBar from '@/components/FilterBar';
import { expenseBreakdown, refData, revenueBreakdown, summary } from '@/lib/metrics';
import { fyLabel, fyMonths, fyOf, currentMonth, monthLabel, quarterMonths } from '@/lib/months';
import { money, pct } from '@/lib/format';
import { parseReportParams } from '@/lib/reportParams';
import { TargetCells } from '@/lib/table';
import { str, type SP } from '@/lib/params';
import IncomeExpense from '@/components/IncomeExpense';

export default async function Reports({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const rp = parseReportParams(sp);
  const { period: p, filters: fl, fy, q, pm } = rp;
  const ref = await refData();
  const [s, byBuRev, byBuExp, byCat, byDept] = await Promise.all([
    summary(p, fl), revenueBreakdown(p, fl, 'bu'), expenseBreakdown(p, fl, 'bu'), expenseBreakdown(p, fl, 'category'), expenseBreakdown(p, fl, 'department'),
  ]);
  const cur = fyOf(currentMonth());
  const fys = Array.from({ length: 6 }, (_, i) => cur - 3 + i);
  const monthsForPick = q ? quarterMonths(fy, q) : fyMonths(fy);
  const ledger = (basis: string, extra: string) => `/expenses?tab=ledger&basis=${basis}&fy=${fy}${q ? `&q=${q}` : ''}${pm ? `&pm=${pm}` : ''}${fl.entityId ? `&entity=${fl.entityId}` : ''}${fl.deptId ? `&dept=${fl.deptId}` : ''}${fl.bankAccountId && basis === 'cash' ? `&account=${fl.bankAccountId}` : ''}${extra}`;
  const firstMonth = p.months[0];
  const buExp = new Map(byBuExp.map((r) => [r.id, r]));
  const buIds = new Set([...byBuRev.map((r) => r.id), ...byBuExp.map((r) => r.id)]);
  const buRows = [...buIds].map((id) => {
    const r = byBuRev.find((x) => x.id === id); const e = buExp.get(id);
    return { id, name: r?.name ?? e?.name ?? 'Unassigned', invoices: r?.invoices ?? 0, cash: r?.cash ?? 0, bt: r?.billing_target ?? null, ct: r?.collection_target ?? null,
      ivt: r?.invoices_vs_target ?? 0, cvt: r?.cash_vs_target ?? 0, accrued: e?.accrued ?? 0, paid: e?.paid ?? 0 };
  }).filter((r) => !fl.buId || r.id === fl.buId);
  const tot = buRows.reduce((t, r) => ({ invoices: t.invoices + r.invoices, cash: t.cash + r.cash, accrued: t.accrued + r.accrued, paid: t.paid + r.paid }), { invoices: 0, cash: 0, accrued: 0, paid: 0 });
  const catTot = byCat.reduce((t, r) => t + r.accrued, 0);

  return (
    <>
      <div className="page-head">
        <div><div className="eyebrow">Monthly report</div><h1>{p.label}</h1><p>Consolidated revenue, expenses and bank movement. Financial year runs April–March.</p></div>
        <a className="btn" href={`/api/reports/export?${rp.qs}`}>Export CSV</a>
      </div>
      <div className="card">
        <FilterBar filters={[
          { name: 'fy', label: 'Financial year', current: String(fy), options: fys.map((y) => ({ value: String(y), label: fyLabel(y) })) },
          { name: 'q', label: 'Quarter', allLabel: 'Full year', options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: `Q${n} (${['Apr–Jun', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar'][n - 1]})` })) },
          { name: 'pm', label: 'Month', allLabel: q ? 'Whole quarter' : 'All months', options: monthsForPick.map((m) => ({ value: m, label: monthLabel(m) })) },
          { name: 'entity', label: 'Entity', allLabel: 'All entities', options: ref.entities.map((x) => ({ value: String(x.id), label: x.name })) },
          { name: 'bu', label: 'Business unit', allLabel: 'All', options: ref.bus.map((x) => ({ value: String(x.id), label: x.name })) },
          { name: 'dept', label: 'Department', allLabel: 'All', options: ref.departments.map((x) => ({ value: String(x.id), label: x.name })) },
          { name: 'account', label: 'Bank account', allLabel: 'All', options: ref.bankAccounts.map((x) => ({ value: String(x.id), label: x.name })) },
        ]} />
        <p className="muted small" style={{ marginBottom: 0 }}>Filters apply where they make sense. Entity and business unit filter revenue. Department filters expenses. Bank account filters bank figures and cash paid. Accrued expenses ignore the bank-account filter.</p>
      </div>

      <div className="grid g4 section">
        <Link className="stat accent" href={`/revenue?month=${firstMonth}`}><div className="label">Invoices raised</div><div className="value">{money(s.invoices, { whole: true })}</div><div className="sub">{s.billingTarget != null ? `${pct(s.invoicesVsTarget / s.billingTarget)} of target ${money(s.billingTarget, { whole: true })}` : 'No billing target'}</div></Link>
        <Link className="stat accent" href={`/revenue?month=${firstMonth}`}><div className="label">Cash received</div><div className="value">{money(s.cash, { whole: true })}</div><div className="sub">{s.collectionTarget != null ? `${pct(s.cashVsTarget / s.collectionTarget)} of target ${money(s.collectionTarget, { whole: true })}` : 'No collection target'}</div></Link>
        <Link className="stat accent" href={ledger('accrual', '')}><div className="label">Accrued expenses</div><div className="value">{money(s.accrued, { whole: true })}</div><div className="sub">Card {money(s.accruedCard, { whole: true })} · Bank {money(s.accruedBank, { whole: true })} · Recorded {money(s.accruedRecorded, { whole: true })}</div></Link>
        <Link className="stat accent" href={ledger('cash', '')}><div className="label">Operating cash paid</div><div className="value">{money(s.cashPaid, { whole: true })}</div></Link>
        <Link className="stat" href={`/bank?month=${firstMonth}${fl.bankAccountId ? `&account=${fl.bankAccountId}` : ''}`}><div className="label">Bank deposits</div><div className="value">{money(s.deposits, { whole: true })}</div><div className="sub">Operating income {money(s.bankOperatingIncome, { whole: true })}</div></Link>
        <Link className="stat" href={`/bank?month=${firstMonth}${fl.bankAccountId ? `&account=${fl.bankAccountId}` : ''}`}><div className="label">Total outflow</div><div className="value">{money(s.outflow, { whole: true })}</div><div className="sub">Non-op {money(s.wdNonOperating, { whole: true })} · Transfers {money(s.wdInternal, { whole: true })}</div></Link>
        <Link className={`stat ${s.unmappedAmount ? 'alert' : ''}`} href={`/expenses?month=${firstMonth}&tab=queue&scope=all-months`}><div className="label">Unmapped</div><div className="value">{money(s.unmappedAmount, { whole: true })}</div><div className="sub">{s.awaitingCount} transactions · bank {money(s.wdUnmapped, { whole: true })} · card {money(s.cardUnmapped, { whole: true })}</div></Link>
        <div className="stat"><div className="label">Net (cash received − operating cash paid)</div><div className={`value ${s.cash - s.cashPaid < 0 ? 'neg' : ''}`}>{money(s.cash - s.cashPaid, { whole: true })}</div></div>
      </div>

      <div className="section"><IncomeExpense fy={fy} basis={str(sp.basis) === 'cash' ? 'cash' : 'accrual'} path="/reports" filters={{ entityId: fl.entityId, buId: fl.buId, deptId: fl.deptId, bankAccountId: fl.bankAccountId }}
        params={Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, str(v)]))} fyOptions={fys.slice(2, 4)} /></div>

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>Target performance</h2>
        <table>
          <thead><tr><th>Measure</th><th className="num">Actual</th><th className="num">Target</th><th className="num">Variance</th><th className="num">Achieved</th></tr></thead>
          <tbody>
            <tr><td>Invoices raised (billing)</td><TargetCells actual={s.invoices} target={s.billingTarget} actualVsTarget={s.invoicesVsTarget} /></tr>
            <tr><td>Cash received (collection)</td><TargetCells actual={s.cash} target={s.collectionTarget} actualVsTarget={s.cashVsTarget} /></tr>
          </tbody>
        </table>
        <p className="muted small">Variance and % achieved compare only the months and business units that have a target.</p>
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>By business unit</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Business unit</th><th className="num">Invoices</th><th className="num">Billing %</th><th className="num">Cash received</th><th className="num">Collection %</th><th className="num">Accrued expenses</th><th className="num">Operating cash paid</th><th className="num">Contribution (invoices − accrued)</th></tr></thead>
          <tbody>
            {buRows.map((r) => (
              <tr key={String(r.id)}>
                <td>{r.name}</td><td className="num">{money(r.invoices)}</td><td className="num">{r.bt ? pct(r.ivt / r.bt) : '—'}</td>
                <td className="num">{money(r.cash)}</td><td className="num">{r.ct ? pct(r.cvt / r.ct) : '—'}</td>
                <td className="num">{r.id ? <Link href={ledger('accrual', `&bu=${r.id}`)}>{money(r.accrued)}</Link> : money(r.accrued)}</td>
                <td className="num">{r.id ? <Link href={ledger('cash', `&bu=${r.id}`)}>{money(r.paid)}</Link> : money(r.paid)}</td>
                <td className={`num ${r.invoices - r.accrued < 0 ? 'neg' : ''}`}>{money(r.invoices - r.accrued)}</td>
              </tr>
            ))}
            <tr className="total"><td>Total</td><td className="num">{money(tot.invoices)}</td><td /><td className="num">{money(tot.cash)}</td><td /><td className="num">{money(tot.accrued)}</td><td className="num">{money(tot.paid)}</td><td className="num">{money(tot.invoices - tot.accrued)}</td></tr>
          </tbody>
        </table></div>
        <p className="muted small">Contribution comes before allocating Chapterone Academy (central) shared costs.</p>
      </div>

      <div className="grid g2 section">
        <div className="card">
          <h2 style={{ marginBottom: 10 }}>By expense category</h2>
          <table>
            <thead><tr><th>Category</th><th className="num">Accrued</th><th className="num">Share</th><th className="num">Cash paid</th></tr></thead>
            <tbody>
              {byCat.length === 0 && <tr><td colSpan={4} className="empty">No mapped expenses in this period.</td></tr>}
              {byCat.map((r) => (
                <tr key={String(r.id)}><td>{r.name}</td>
                  <td className="num">{r.id ? <Link href={ledger('accrual', `&cat=${r.id}${fl.buId ? `&bu=${fl.buId}` : ''}`)}>{money(r.accrued)}</Link> : money(r.accrued)}</td>
                  <td className="num">{catTot ? pct(r.accrued / catTot) : '—'}</td>
                  <td className="num">{r.id ? <Link href={ledger('cash', `&cat=${r.id}${fl.buId ? `&bu=${fl.buId}` : ''}`)}>{money(r.paid)}</Link> : money(r.paid)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 style={{ marginBottom: 10 }}>By department</h2>
          <table>
            <thead><tr><th>Department</th><th className="num">Accrued</th><th className="num">Cash paid</th></tr></thead>
            <tbody>
              {byDept.length === 0 && <tr><td colSpan={3} className="empty">No mapped expenses in this period.</td></tr>}
              {byDept.map((r) => (
                <tr key={String(r.id)}><td>{r.name}</td>
                  <td className="num">{r.id ? <Link href={ledger('accrual', `&dept=${r.id}${fl.buId ? `&bu=${fl.buId}` : ''}`)}>{money(r.accrued)}</Link> : money(r.accrued)}</td>
                  <td className="num">{money(r.paid)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>Bank movement</h2>
        <table><tbody>
          <tr><td>Deposits</td><td className="num">{money(s.deposits)}</td><td className="muted small">of which operating income {money(s.bankOperatingIncome)}, not classified {money(s.depositsUnclassified)}</td></tr>
          <tr><td>Operating payments</td><td className="num">{money(s.wdOperating)}</td><td /></tr>
          <tr><td>Non-operating payments</td><td className="num">{money(s.wdNonOperating)}</td><td /></tr>
          <tr><td>Internal transfers</td><td className="num">{money(s.wdInternal)}</td><td /></tr>
          <tr><td>Unmapped withdrawals</td><td className="num">{money(s.wdUnmapped)}</td><td /></tr>
          <tr className="total"><td>Total outflow</td><td className="num">{money(s.outflow)}</td><td /></tr>
          <tr><td>Net bank movement</td><td className="num">{money(s.deposits - s.outflow)}</td><td /></tr>
        </tbody></table>
      </div>
    </>
  );
}
