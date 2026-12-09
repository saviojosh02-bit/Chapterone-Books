import SectionTabs from '@/components/SectionTabs';
import Link from 'next/link';
import { sql } from '@/lib/db';
import MonthPicker from '@/components/MonthPicker';
import FilterBar from '@/components/FilterBar';
import TrendChart from '@/components/TrendChart';
import { refData, summary } from '@/lib/metrics';
import { fyLabel, fyMonths, fyOf, monthLabel, monthStart, MONTHS_SHORT, nextMonthStart, periodFrom } from '@/lib/months';
import { money } from '@/lib/format';
import { intParam, monthParam, type SP } from '@/lib/params';

export default async function BankOverview({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const month = monthParam(sp.month);
  const acct = intParam(sp.account);
  const ref = await refData();
  const s = await summary(periodFrom({ month }), { bankAccountId: acct });
  const fy = fyOf(month); const months = fyMonths(fy);
  const fyFrom = monthStart(months[0]), fyTo = nextMonthStart(months[11]);
  const acctCond = acct ? sql`AND bank_account_id = ${acct}` : sql``;

  const byAccount = await sql<{ id: number; name: string; deposits: number; withdrawals: number; operating: number; non_operating: number; internal: number; unmapped: number; op_income: number }[]>`
    SELECT ba.id, ba.name,
      coalesce((SELECT sum(amount) FROM bank_transactions WHERE bank_account_id=ba.id AND amount>0 AND txn_date >= ${monthStart(month)} AND txn_date < ${nextMonthStart(month)}),0)::numeric AS deposits,
      coalesce((SELECT sum(amount) FROM bank_transactions WHERE bank_account_id=ba.id AND amount>0 AND category='operating_income' AND txn_date >= ${monthStart(month)} AND txn_date < ${nextMonthStart(month)}),0)::numeric AS op_income,
      coalesce(sum(w.outflow),0)::numeric AS withdrawals, coalesce(sum(w.operating),0)::numeric AS operating, coalesce(sum(w.non_operating),0)::numeric AS non_operating,
      coalesce(sum(w.internal_transfer),0)::numeric AS internal, coalesce(sum(w.unmapped),0)::numeric AS unmapped
    FROM bank_accounts ba LEFT JOIN v_withdrawal_split w ON w.bank_account_id = ba.id AND w.txn_date >= ${monthStart(month)} AND w.txn_date < ${nextMonthStart(month)}
    ${acct ? sql`WHERE ba.id = ${acct}` : sql``}
    GROUP BY ba.id, ba.name ORDER BY ba.name`;

  const monthly = await sql<{ month: string; deposits: number; op_income: number; withdrawals: number; operating: number; non_operating: number; internal: number; unmapped: number }[]>`
    WITH m AS (SELECT generate_series(${fyFrom}::date, (${fyTo}::date - interval '1 month')::date, interval '1 month')::date AS month),
    d AS (SELECT date_trunc('month', txn_date)::date AS month, sum(amount) dep, sum(amount) FILTER (WHERE category='operating_income') opi
          FROM bank_transactions WHERE amount > 0 AND txn_date >= ${fyFrom} AND txn_date < ${fyTo} ${acctCond} GROUP BY 1),
    w AS (SELECT date_trunc('month', txn_date)::date AS month, sum(outflow) o, sum(operating) op, sum(non_operating) nop, sum(internal_transfer) it, sum(unmapped) un
          FROM v_withdrawal_split WHERE txn_date >= ${fyFrom} AND txn_date < ${fyTo} ${acctCond} GROUP BY 1)
    SELECT to_char(m.month,'YYYY-MM') AS month, coalesce(d.dep,0)::numeric AS deposits, coalesce(d.opi,0)::numeric AS op_income,
      coalesce(w.o,0)::numeric AS withdrawals, coalesce(w.op,0)::numeric AS operating, coalesce(w.nop,0)::numeric AS non_operating,
      coalesce(w.it,0)::numeric AS internal, coalesce(w.un,0)::numeric AS unmapped
    FROM m LEFT JOIN d USING (month) LEFT JOIN w USING (month) ORDER BY m.month`;
  const cashRows = await sql<{ month: string; cash: number | null }[]>`
    SELECT to_char(month,'YYYY-MM') AS month, sum(cash_received)::numeric AS cash FROM revenue_entries
    WHERE month >= ${fyFrom} AND month < ${fyTo} ${acct ? sql`AND entity_id = (SELECT entity_id FROM bank_accounts WHERE id=${acct})` : sql``} GROUP BY 1`;
  const cashBy = new Map(cashRows.map((r) => [r.month, r.cash]));
  const chart = monthly.map((r) => ({ label: MONTHS_SHORT[Number(r.month.slice(5)) - 1], Deposits: r.deposits, Withdrawals: r.withdrawals, 'Operating income (bank)': r.op_income, 'Cash received (manual)': cashBy.get(r.month) ?? null }));
  const q = `?month=${month}${acct ? `&account=${acct}` : ''}`;

  return (
    <>
      <SectionTabs tabs={[{ href: '/bank', label: 'Bank overview' }, { href: '/bank/statements', label: 'Bank statements' }, { href: '/cards', label: 'Credit card statements' }]} />
      <div className="page-head">
        <div><div className="eyebrow">Bank overview</div><h1>{monthLabel(month)}</h1><p>Deposits, withdrawals and net movement by month and account.</p></div>
        <div className="toolbar">
          <FilterBar filters={[{ name: 'account', label: 'Account', allLabel: 'All accounts', options: ref.bankAccounts.map((a) => ({ value: String(a.id), label: a.name })) }]} />
          <MonthPicker month={month} />
        </div>
      </div>
      <div className="grid g4">
        <div className="stat accent"><div className="label">Total deposits</div><div className="value">{money(s.deposits, { whole: true })}</div><div className="sub">{s.depositsUnclassifiedCount} not classified</div></div>
        <div className="stat accent"><div className="label">Total withdrawals</div><div className="value">{money(s.outflow, { whole: true })}</div></div>
        <div className="stat"><div className="label">Net bank movement</div><div className={`value ${s.deposits - s.outflow < 0 ? 'neg' : ''}`}>{money(s.deposits - s.outflow, { whole: true })}</div></div>
        <Link className={`stat ${s.wdUnmapped ? 'alert' : ''}`} href={`/expenses${q}`}><span className="go">→</span><div className="label">Unmapped withdrawals</div><div className="value">{money(s.wdUnmapped, { whole: true })}</div><div className="sub">{s.awaitingBank} awaiting{s.settlementsOpen ? ` · ${s.settlementsOpen} settlement(s) to link` : ''}</div></Link>
      </div>

      <div className="grid g2 section">
        <div className="card">
          <div className="card-head"><h2>Withdrawals</h2><Link className="small" href={`/bank/statements${q}`}>Statement →</Link></div>
          <table><tbody>
            <tr><td>Operating payments</td><td className="num">{money(s.wdOperating)}</td></tr>
            <tr><td>Non-operating payments</td><td className="num">{money(s.wdNonOperating)}</td></tr>
            <tr><td>Internal transfers</td><td className="num">{money(s.wdInternal)}</td></tr>
            <tr><td>Unmapped withdrawals</td><td className="num">{money(s.wdUnmapped)}</td></tr>
            <tr className="total"><td>Total withdrawals</td><td className="num">{money(s.outflow)}</td></tr>
          </tbody></table>
          <p className="muted small">Card bill payments count as operating to the extent they’re linked to operating card charges.</p>
        </div>
        <div className="card">
          <div className="card-head"><h2>Deposits</h2><Link className="small" href={`/bank/statements${q}`}>Classify deposits →</Link></div>
          <table><tbody>
            <tr><td>Operating income (bank-derived)</td><td className="num">{money(s.bankOperatingIncome)}</td></tr>
            <tr><td>Other classified deposits</td><td className="num">{money(s.deposits - s.bankOperatingIncome - s.depositsUnclassified)}</td></tr>
            <tr><td>Not yet classified</td><td className="num">{money(s.depositsUnclassified)}</td></tr>
            <tr className="total"><td>Total deposits</td><td className="num">{money(s.deposits)}</td></tr>
          </tbody></table>
          <h3 className="mt" style={{ marginBottom: 6 }}>Compared with manually reported cash</h3>
          <table><tbody>
            <tr><td>Cash received (Revenue module)</td><td className="num">{s.cashEntered ? money(s.cash) : 'Not entered'}</td></tr>
            <tr><td>Bank-derived operating income</td><td className="num">{money(s.bankOperatingIncome)}</td></tr>
            <tr className="total"><td>Difference</td><td className="num">{s.cashEntered ? money(s.cash - s.bankOperatingIncome) : '—'}</td></tr>
          </tbody></table>
          {acct ? <p className="muted small">Cash received is for this account’s entity; other accounts of the same entity aren’t subtracted.</p> : null}
        </div>
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>By account · {monthLabel(month)}</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Account</th><th className="num">Deposits</th><th className="num">Operating income</th><th className="num">Withdrawals</th><th className="num">Operating</th><th className="num">Non-operating</th><th className="num">Internal</th><th className="num">Unmapped</th><th className="num">Net</th></tr></thead>
          <tbody>
            {byAccount.length === 0 && <tr><td colSpan={9} className="empty">No bank accounts yet.</td></tr>}
            {byAccount.map((a) => (
              <tr key={a.id}><td><Link href={`/bank/statements?month=${month}&account=${a.id}`}>{a.name}</Link></td>
                <td className="num">{money(a.deposits)}</td><td className="num">{money(a.op_income)}</td><td className="num">{money(a.withdrawals)}</td><td className="num">{money(a.operating)}</td>
                <td className="num">{money(a.non_operating)}</td><td className="num">{money(a.internal)}</td><td className="num">{money(a.unmapped)}</td>
                <td className={`num ${a.deposits - a.withdrawals < 0 ? 'neg' : 'pos'}`}>{money(a.deposits - a.withdrawals)}</td></tr>
            ))}
          </tbody>
        </table></div>
      </div>

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>Monthly movement · {fyLabel(fy)}</h2>
        <TrendChart data={chart} series={[
          { key: 'Deposits', name: 'Deposits', color: '#00C3FF' }, { key: 'Withdrawals', name: 'Withdrawals', color: '#172F82' },
          { key: 'Operating income (bank)', name: 'Operating income (bank)', color: '#0f8a5f', type: 'line' },
          { key: 'Cash received (manual)', name: 'Cash received (manual)', color: '#a35d00', type: 'line' },
        ]} />
        <div className="table-wrap mt"><table>
          <thead><tr><th>Month</th><th className="num">Deposits</th><th className="num">Operating income</th><th className="num">Cash received (manual)</th><th className="num">Withdrawals</th><th className="num">Operating</th><th className="num">Non-op</th><th className="num">Internal</th><th className="num">Unmapped</th><th className="num">Net</th></tr></thead>
          <tbody>{monthly.map((r) => (
            <tr key={r.month}><td><Link href={`/bank?month=${r.month}${acct ? `&account=${acct}` : ''}`}>{monthLabel(r.month)}</Link></td>
              <td className="num">{money(r.deposits)}</td><td className="num">{money(r.op_income)}</td><td className="num">{cashBy.get(r.month) != null ? money(cashBy.get(r.month)!) : <span className="muted">Not entered</span>}</td>
              <td className="num">{money(r.withdrawals)}</td><td className="num">{money(r.operating)}</td><td className="num">{money(r.non_operating)}</td><td className="num">{money(r.internal)}</td><td className="num">{money(r.unmapped)}</td>
              <td className={`num ${r.deposits - r.withdrawals < 0 ? 'neg' : ''}`}>{money(r.deposits - r.withdrawals)}</td></tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}
