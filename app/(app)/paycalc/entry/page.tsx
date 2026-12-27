import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { MONTH_RE, monthName, fmt } from '@/lib/paycalc';
import type { EntryRow } from '@/lib/payentry';
import EntryGrid, { type ERow } from '@/components/payroll/EntryGrid';
import EntryActions from '@/components/payroll/EntryActions';

export const metadata = { title: 'Monthly payroll entry · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function Entry({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const u = await requireUser(); if (u.role !== 'admin') redirect('/paycalc');
  const ms = await sql<{ month: string }[]>`SELECT month FROM pay_month UNION SELECT month FROM pay_entry ORDER BY month DESC`;
  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : ms[0]?.month ?? '2026-12';
  const rows = await sql<EntryRow[]>`SELECT month, sid, status, pay_status, data FROM pay_entry WHERE month = ${month} ORDER BY sid`;
  const [m] = await sql<{ n: number }[]>`SELECT count(DISTINCT sid)::int AS n FROM pay_calc WHERE month = ${month} AND status = 'Approved' AND sid NOT LIKE 'GRP:%' AND sid NOT IN (SELECT sid FROM pay_entry WHERE month = ${month})`;
  const drafts = rows.filter((r) => r.status === 'Draft').length, approved = rows.filter((r) => r.status === 'Approved');
  const unpaid = approved.filter((r) => r.pay_status !== 'Paid'), unpaidNet = unpaid.reduce((s, r) => s + r.data.snap.net, 0);
  const net = rows.reduce((s, r) => s + r.data.snap.net, 0), gross = rows.reduce((s, r) => s + r.data.snap.final, 0), ctc = rows.reduce((s, r) => s + r.data.snap.ctc, 0);
  const er: ERow[] = rows.map((r) => ({ sid: r.sid, status: r.status, pay_status: r.pay_status, in: r.data.in as ERow['in'], snap: r.data.snap }));
  const picker = [...new Set([...ms.map((x) => x.month), month])].sort().reverse();
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Monthly payroll entry</h1><p>Created from approved calculation rows. Rules and agreements work out gross, deductions and net payable; you add bonus, other deductions and holds. Approved rows are frozen, and late payments only change payment status and date.</p></div>
        <EntryActions month={month} drafts={drafts} missing={m.n} /></div>
      <div className="card">
        <div className="pc-head">
          <form method="get" className="pc-mp"><label>Payroll month <select name="month" defaultValue={month}>{picker.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}</select></label><button className="btn ghost sm" type="submit">Go</button></form>
          <span className="small muted">{rows.length} people · {drafts} draft · {approved.length} approved · gross ₹{fmt(gross)} · net ₹{fmt(net)} · employer cost ₹{fmt(ctc)}</span>
          {unpaid.length > 0 && <span className="pc-pill open">{unpaid.length} approved, not paid yet · ₹{fmt(unpaidNet)}</span>}
        </div>
        <EntryGrid month={month} rows={er} editable />
      </div>
    </div>
  );
}
