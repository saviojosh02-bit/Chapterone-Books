import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Stat } from '@/components/ins/ui';
import { MonthSelect } from '@/components/ins/Close';
import { monthLabel, type Snap } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Internal report · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
type R = { sent: boolean; note: string; snap: Snap };

export default async function Report({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const months = await sql<{ month: string }[]>`SELECT to_char(month,'YYYY-MM-DD') AS month FROM ins_months WHERE status = 'closed' ORDER BY month DESC`;
  if (!months.length) return <InsightsShell title="Internal report" sub="One month at a glance."><div className="uk-card muted">No month has been closed yet. Close a month from the Invoicing tracker.</div></InsightsShell>;
  const month = months.find((x) => x.month.slice(0, 7) === sp.m)?.month ?? months[0].month;
  const rows = await sql<R[]>`SELECT sent, note, snap FROM ins_invoices WHERE month = ${month} AND snap IS NOT NULL ORDER BY snap->>'cas_id'`;
  const inr = (r: R) => Number(r.snap.inr) || 0; const sum = (a: R[]) => a.reduce((s, r) => s + inr(r), 0);
  const ex = rows.filter((r) => r.snap.status !== 'New Admission'), nw = rows.filter((r) => r.snap.status === 'New Admission');
  const tbl = (a: R[]) => <table className="ix-t" style={{ width: '100%' }}><thead><tr><th /><th className="num">Count</th><th className="num">Value (INR)</th></tr></thead><tbody>
    <tr><td><i className="ix-dot" style={{ background: '#10B981' }} />Invoice sent</td><td className="num">{a.filter((r) => r.sent).length}</td><td className="num">{num(sum(a.filter((r) => r.sent)))}</td></tr>
    <tr><td><i className="ix-dot" style={{ background: '#F59E0B' }} />Invoice pending</td><td className="num">{a.filter((r) => !r.sent).length}</td><td className="num">{num(sum(a.filter((r) => !r.sent)))}</td></tr></tbody></table>;
  const shortOf = (r: R) => Number((r.snap as { short?: number }).short) || 0;
  const notes = rows.filter((r) => (!r.sent || shortOf(r) > 0) && r.note.trim());
  return (
    <InsightsShell title="Internal report" sub="One month at a glance: students, MRR, invoices sent and not sent."
      actions={<MonthSelect label="Reporting month:" base="/insights/revenue/report" value={month.slice(0, 7)} months={months.map((x) => ({ v: x.month.slice(0, 7), l: monthLabel(x.month) }))} />}>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
        <Stat icon="users" color="b" label="Existing active students" value={String(ex.length)} />
        <Stat icon="plus" color="g" label="New admissions" value={String(nw.length)} />
        <Stat icon="users" color="p" label="Total students" value={String(rows.length)} />
        <Stat icon="dollar" color="b" label="Existing active MRR" value={rs(sum(ex))} />
        <Stat icon="dollar" color="g" label="New admission MRR" value={rs(sum(nw))} />
        <Stat icon="dollar" color="p" label="Total invoice base" value={rs(sum(rows))} />
      </div>
      <div className="uk-two"><div className="uk-card"><h2>Existing students invoicing</h2>{tbl(ex)}</div><div className="uk-card"><h2>New admission invoicing</h2>{tbl(nw)}</div></div>
      <div className="uk-card"><h2>Notes and reasons</h2><p>Why invoices were not sent or were billed short</p>
        <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Customer</th><th>Reason</th></tr></thead>
          <tbody>{notes.slice(0, 60).map((r) => <tr key={r.snap.cas_id}><td><b>{r.snap.cas_id}</b> · {r.snap.name}</td><td><span className="uk-tag">{r.note}</span>{shortOf(r) > 0 && <small className="muted"> · short {rs(shortOf(r))}</small>}</td></tr>)}
            {!notes.length && <tr><td colSpan={2} className="muted" style={{ padding: 16 }}>No reasons were written.</td></tr>}</tbody></table></div>
        {notes.length > 60 && <p className="muted" style={{ fontSize: 12 }}>Showing 60 of {notes.length}.</p>}</div>
    </InsightsShell>
  );
}
