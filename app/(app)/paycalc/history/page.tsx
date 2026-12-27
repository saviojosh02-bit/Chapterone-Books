import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { monthName, nextMonth, fmt, fmtS } from '@/lib/paycalc';
import DeleteMonth from '@/components/paycalc/DeleteMonth';
import { pct, sum, type AggRow } from '@/lib/paycalcAgg';

export const metadata = { title: 'Calculation history · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function History() {
  const user = await requireUser(); const admin = user.role === 'admin';
  const ms = await sql<{ month: string; state: string; closed_at: string | null }[]>`SELECT month, state, closed_at::text FROM pay_month ORDER BY month DESC`;
  const all = await sql<AggRow[]>`SELECT month, sid, grp, status, data FROM pay_calc`;
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Calculation history</h1><p>Every working month, frozen once it is closed. Open a month to see the full sheet, read only.</p></div></div>
      <div className="card"><div className="pc-wrap"><table className="ppl-t pc-plain">
        <thead><tr><th>Working month</th><th>Paid in</th><th>State</th><th className="rt">People</th><th className="rt">Employer CTC</th><th className="rt">Gross payroll</th><th className="rt">Work allocation</th><th className="rt">Leakage</th><th className="rt">Leakage %</th><th>Not approved</th><th /></tr></thead>
        <tbody>{ms.map((m) => { const rows = all.filter((r) => r.month === m.month), ap = rows.filter((r) => r.status === 'Approved'), t = sum(ap), na = rows.filter((r) => r.status !== 'Approved').length;
          return <tr key={m.month}><td><b>{monthName(m.month)}</b></td><td>{monthName(nextMonth(m.month))}</td><td><span className={'pc-pill ' + (m.state === 'Open' ? 'open' : 'closed')}>{m.state}</span></td>
            <td className="rt">{fmt(t.heads)}</td><td className="rt">{fmt(t.ctc)}</td><td className="rt">{fmt(t.gross)}</td><td className="rt">{fmt(t.alloc)}</td><td className="rt">{fmtS(t.leak) === '0' ? '–' : fmtS(t.leak)}</td><td className="rt">{t.ctc ? pct(t.leak, t.ctc).toFixed(1) + '%' : '–'}</td>
            <td>{na ? <span className="small">{na} row{na === 1 ? '' : 's'}</span> : <span className="muted">–</span>}</td>
            <td className="rt">{rows.some((r) => !r.sid.startsWith('GRP:')) ? <Link href={`/paycalc?month=${m.month}`}>Open</Link> : <span className="small muted">totals only</span>}{admin && <DeleteMonth month={m.month} label={monthName(m.month)} rows={rows.length} />}</td></tr>; })}</tbody>
      </table></div><p className="small muted" style={{ marginBottom: 0 }}>Totals count Approved rows. April to June 2026 were loaded as vertical totals from your sheet.</p></div>
    </div>
  );
}
