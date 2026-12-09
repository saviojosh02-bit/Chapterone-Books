import { Suspense } from 'react';
import Link from 'next/link';
import MonthPicker from '@/components/MonthPicker';
import { summary } from '@/lib/metrics';
import { periodFrom, monthLabel, fyOf, currentMonth } from '@/lib/months';
import IncomeExpense from '@/components/IncomeExpense';
import { intParam, str } from '@/lib/params';
import { money, pct } from '@/lib/format';
import { monthParam, type SP } from '@/lib/params';

export default async function Overview({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const month = monthParam(sp.month);
  const s = await summary(periodFrom({ month }));
  const q = `?month=${month}`;
  const basis = str(sp.basis) === 'cash' ? 'cash' : 'accrual';
  const fy = intParam(sp.fy) ?? fyOf(month);
  const cur = fyOf(currentMonth());
  const notEntered = s.invoicesEntered === 0 && s.cashEntered === 0;
  return (
    <>
      <div className="page-head">
        <div><h1>Financial overview</h1><div className="muted small" style={{ marginTop: 2 }}>{monthLabel(month)}</div><p>Revenue as reported, expenses on accrual and cash basis, and bank movement for the month.</p></div>
        <MonthPicker month={month} />
      </div>

      {s.awaitingCount > 0 && (
        <div className="notice warn"><strong>{s.awaitingCount}</strong> transaction{s.awaitingCount === 1 ? '' : 's'} awaiting mapping this month ({money(s.unmappedAmount)} unmapped). <Link href={`/expenses${q}`}>Open the mapping queue →</Link></div>
      )}

      <h2 className="section" style={{ marginBottom: 10 }}>Revenue</h2>
      <div className="grid g4">
        <Link className="stat accent" href={`/revenue${q}`}><span className="go">→</span>
          <div className="label">Invoices raised</div><div className="value">{s.invoicesEntered ? money(s.invoices, { whole: true }) : 'Not entered'}</div>
          <div className="sub">{s.billingTarget != null ? `${pct(s.invoicesVsTarget / s.billingTarget)} of billing target` : 'Accrual · manual entry'}</div></Link>
        <Link className="stat accent" href={`/revenue${q}`}><span className="go">→</span>
          <div className="label">Cash received</div><div className="value">{s.cashEntered ? money(s.cash, { whole: true }) : 'Not entered'}</div>
          <div className="sub">{s.collectionTarget != null ? `${pct(s.cashVsTarget / s.collectionTarget)} of collection target` : 'Manual entry'}</div></Link>
        <Link className="stat" href={`/bank${q}`}><span className="go">→</span>
          <div className="label">Bank operating income</div><div className="value">{money(s.bankOperatingIncome, { whole: true })}</div>
          <div className="sub">Deposits marked operating · compare with cash received</div></Link>
        <Link className="stat" href={`/bank${q}`}><span className="go">→</span>
          <div className="label">Bank deposits</div><div className="value">{money(s.deposits, { whole: true })}</div>
          <div className="sub">{s.depositsUnclassifiedCount ? `${s.depositsUnclassifiedCount} not yet classified` : 'All classified'}</div></Link>
      </div>
      {notEntered && <p className="muted small">Revenue for {monthLabel(month)} hasn’t been entered yet. <Link href={`/revenue/entry${q}`}>Enter it</Link>.</p>}

      <h2 className="section" style={{ marginBottom: 10 }}>Expenses &amp; bank</h2>
      <div className="grid g4">
        <Link className="stat accent" href={`/expenses${q}&tab=ledger`}><span className="go">→</span>
          <div className="label">Accrued operating expenses</div><div className="value">{money(s.accrued, { whole: true })}</div>
          <div className="sub">Card {money(s.accruedCard, { whole: true })} · Bank {money(s.accruedBank, { whole: true })} · Recorded {money(s.accruedRecorded, { whole: true })}</div></Link>
        <Link className="stat hero" href={`/expenses${q}&tab=ledger&basis=cash`}><span className="go">→</span>
          <div className="label">Operating cash paid</div><div className="value">{money(s.cashPaid, { whole: true })}</div>
          <div className="sub">Includes card bills settled this month</div></Link>
        <Link className="stat" href={`/bank${q}`}><span className="go">→</span>
          <div className="label">Total bank outflow</div><div className="value">{money(s.outflow, { whole: true })}</div>
          <div className="sub">Non-op {money(s.wdNonOperating, { whole: true })} · Transfers {money(s.wdInternal, { whole: true })}</div></Link>
        <Link className={`stat ${s.awaitingCount ? 'alert' : ''}`} href={`/expenses${q}`}><span className="go">→</span>
          <div className="label">Awaiting mapping</div><div className="value">{s.awaitingCount}</div>
          <div className="sub">{s.awaitingBank} bank · {s.awaitingCard} card{s.settlementsOpen ? ` · ${s.settlementsOpen} settlement${s.settlementsOpen > 1 ? 's' : ''} to link` : ''} · {money(s.unmappedAmount, { whole: true })}</div></Link>
      </div>

      <div className="section">
        <Suspense
          key={`${fy}-${basis}`}
          fallback={
            <div className="card" style={{ minHeight: 360 }}>
              <div className="card-head"><h2>Income and Expense</h2></div>
              <p className="small muted" role="status">Loading chart…</p>
            </div>
          }
        >
          <IncomeExpense fy={fy} basis={basis} path="/overview" params={{ month, fy: String(fy), basis }} fyOptions={[cur - 1, cur]} />
        </Suspense>
      </div>

      <div className="grid g2 section">
        <div className="card">
          <div className="card-head"><h2>Cash received vs bank</h2><Link className="small" href={`/bank${q}`}>Bank overview →</Link></div>
          <table><tbody>
            <tr><td>Cash received (manual)</td><td className="num">{s.cashEntered ? money(s.cash) : 'Not entered'}</td></tr>
            <tr><td>Bank-derived operating income</td><td className="num">{money(s.bankOperatingIncome)}</td></tr>
            <tr className="total"><td>Difference</td><td className="num">{s.cashEntered ? money(s.cash - s.bankOperatingIncome) : '—'}</td></tr>
          </tbody></table>
          <p className="muted small">Differences are expected when collections land in a gateway first (e.g. Razorpay settles net of fees) or deposits aren’t classified yet.</p>
        </div>
        <div className="card">
          <div className="card-head"><h2>Where the money went</h2><Link className="small" href={`/bank${q}`}>Details →</Link></div>
          <table><tbody>
            <tr><td>Operating payments</td><td className="num">{money(s.wdOperating)}</td></tr>
            <tr><td>Non-operating payments</td><td className="num">{money(s.wdNonOperating)}</td></tr>
            <tr><td>Internal transfers</td><td className="num">{money(s.wdInternal)}</td></tr>
            <tr><td>Unmapped withdrawals</td><td className="num">{money(s.wdUnmapped)}</td></tr>
            <tr className="total"><td>Total bank outflow</td><td className="num">{money(s.outflow)}</td></tr>
          </tbody></table>
        </div>
      </div>
    </>
  );
}
