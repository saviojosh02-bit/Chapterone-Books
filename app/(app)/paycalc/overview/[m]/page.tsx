import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { fmt } from '@/lib/paycalc';
import { initials } from '@/lib/people';

export const metadata = { title: 'Payroll detail · Chapterone Academy' };
export const dynamic = 'force-dynamic';

const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MRE = /^\d{4}-(0[1-9]|1[0-2])$/;
const R = (n: number) => (n ? fmt(Math.round(n)) : '–');
type Row = { m: string; sid: string; name: string; d: Record<string, unknown> };
const n = (d: Record<string, unknown>, k: string) => Number(d[k]) || 0;

/** The people behind one row of the Overview table: every payslip in the register for that month (or for the whole period). */
export default async function Detail({ params, searchParams }: { params: Promise<{ m: string }>; searchParams: Promise<{ ms?: string }> }) {
  const { m } = await params;
  const sp = await searchParams;
  await requireUser();
  const months = m === 'all' ? (sp.ms ?? '').split(',').filter((x) => MRE.test(x)) : MRE.test(m) ? [m] : [];
  if (!months.length) notFound();
  const rows = await sql<Row[]>`SELECT m, sid, name, data AS d FROM fin_payslip WHERE m = ANY(${months}) AND COALESCE(data->>'appr', '') <> 'Draft' ORDER BY m, sid`;
  const title = months.length === 1 ? `${MN[Number(months[0].slice(5)) - 1]} ${months[0].slice(0, 4)}` : `${MN[Number(months[0].slice(5)) - 1]} to ${MN[Number(months[months.length - 1].slice(5)) - 1]}`;
  const tot = (f: (r: Row) => number) => rows.reduce((t, r) => t + f(r), 0);
  const other = (r: Row) => n(r.d, 'oded') + n(r.d, 'oc');
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Payroll · {title}</h1><p><Link href="/paycalc/overview">← Overview</Link> · {new Set(rows.map((r) => r.sid)).size} people, {rows.length} payslips</p></div></div>
      <div className="dash-card dash-tblcard">
        <div className="pc-wrap"><table className="ppl-t pc-plain dash-tbl">
          <thead><tr>{months.length > 1 && <th>Month</th>}<th>Person</th><th>Role</th><th>Business unit</th><th className="rt">Gross payroll</th><th className="rt">TDS</th><th className="rt">Retention</th><th className="rt">Employee PF</th><th className="rt">Professional tax</th><th className="rt">Labour welfare fund</th><th className="rt">Other deductions</th><th className="rt">Bonus</th><th className="rt">Retention release</th><th className="rt">Net payable</th><th>Status</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.m + r.sid + n(r.d, 'net')}>
              {months.length > 1 && <td>{MN[Number(r.m.slice(5)) - 1]}</td>}
              <td><Link href={`/people/${r.sid}`} className="ppl-who"><span className="ppl-av">{initials(r.name)}</span><span><b>{r.name}</b><small>{r.sid}</small></span></Link></td>
              <td>{String(r.d.role ?? '') || '–'}</td><td>{String(r.d.bu ?? '') || '–'}</td>
              <td className="rt">{R(n(r.d, 'gross'))}</td><td className="rt">{R(n(r.d, 'tds'))}</td><td className="rt">{R(n(r.d, 'ret'))}</td><td className="rt">{R(n(r.d, 'epf'))}</td>
              <td className="rt">{R(n(r.d, 'pt'))}</td><td className="rt">{R(n(r.d, 'lwf'))}</td><td className="rt">{R(other(r))}</td><td className="rt">{R(n(r.d, 'allow'))}</td><td className="rt">{R(n(r.d, 'rel'))}</td><td className="rt"><b>{R(n(r.d, 'net'))}</b></td>
              <td>{String(r.d.pst ?? '').startsWith('Paid') ? <span className="pill ok">Paid</span> : <span className="pill warn">{String(r.d.pst ?? '') || 'Pending'}</span>}</td>
            </tr>))}</tbody>
          <tfoot><tr>{months.length > 1 && <td />}<td><b>Total</b></td><td /><td /><td className="rt">{R(tot((r) => n(r.d, 'gross')))}</td><td className="rt">{R(tot((r) => n(r.d, 'tds')))}</td><td className="rt">{R(tot((r) => n(r.d, 'ret')))}</td><td className="rt">{R(tot((r) => n(r.d, 'epf')))}</td><td className="rt">{R(tot((r) => n(r.d, 'pt')))}</td><td className="rt">{R(tot((r) => n(r.d, 'lwf')))}</td><td className="rt">{R(tot(other))}</td><td className="rt">{R(tot((r) => n(r.d, 'allow')))}</td><td className="rt">{R(tot((r) => n(r.d, 'rel')))}</td><td className="rt"><b>{R(tot((r) => n(r.d, 'net')))}</b></td><td /></tr></tfoot>
        </table></div>
      </div>
    </div>
  );
}
