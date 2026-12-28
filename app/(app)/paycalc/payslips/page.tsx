import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { MONTH_RE, monthName, fmt } from '@/lib/paycalc';
import { hasSlip, slipRows } from '@/lib/payslipDb';

export const metadata = { title: 'Payslips · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function Payslips({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const u = await requireUser(); if (u.role !== 'admin') redirect('/paycalc');
  const ms = await sql<{ month: string }[]>`SELECT DISTINCT month FROM pay_entry ORDER BY month DESC`;
  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : ms[0]?.month ?? '2026-12';
  const rows = await slipRows(month);
  const ready = rows.filter(hasSlip);
  const picker = [...new Set([...ms.map((x) => x.month), month])].sort().reverse();
  const emp = ready.filter((r) => r.person.work_type === 'Employee').length;
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Payslips</h1><p>One payslip for every approved payroll entry, for employees and contractors. Download one, or the whole month as a ZIP. Nothing is sent to anyone from here.</p></div>
        {ready.length > 0 && <a className="btn" href={`/api/payslips/${month}`}>Download all ({ready.length}) as ZIP</a>}</div>
      <div className="card">
        <div className="pc-head">
          <form method="get" className="pc-mp"><label>Payroll month <select name="month" defaultValue={month}>{picker.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select></label><button className="btn ghost sm">Show</button></form>
          <span className="small muted">{ready.length} payslips ready · {emp} employees · {ready.length - emp} contractors and partners · {rows.length - ready.length} not ready (entry not approved)</span>
        </div>
        <table className="small">
          <thead><tr><th>ID</th><th>Name</th><th>Type</th><th>Role</th><th className="num">Net payable</th><th>Entry</th><th>Payment</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sid}>
                <td>{r.sid}</td><td>{r.person.name}</td><td>{r.person.work_type}</td><td>{r.person.role}</td><td className="num">₹{fmt(r.snap.net)}</td>
                <td><span className={`pc-pill ${r.status === 'Approved' ? 'ok' : 'open'}`}>{r.status}</span></td><td>{r.pay_status}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{hasSlip(r) ? <><a className="btn ghost sm" href={`/api/payslips/${month}/${r.sid}?view=1`} target="_blank" rel="noreferrer">View</a> <a className="btn ghost sm" href={`/api/payslips/${month}/${r.sid}`}>Download</a></> : <span className="muted">Approve the entry first</span>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="muted" style={{ padding: 24, textAlign: 'center' }}>No payroll entries for this month. Build and approve them in Monthly payroll entry.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
