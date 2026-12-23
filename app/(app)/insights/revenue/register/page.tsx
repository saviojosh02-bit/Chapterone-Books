import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Stat } from '@/components/ins/ui';
import { monthLabel } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Monthly register · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const CH = [['#E4ECFF', '#2A5BD6'], ['#DFF6EB', '#12875A'], ['#EDE6FF', '#6B3FD6'], ['#FFEBCB', '#C47A00']];

export default async function Register() {
  const u = await requireUser();
  const rows = await sql<{ month: string; n: number; sent: number; inr: number; sentinr: number }[]>`
    SELECT to_char(m.month,'YYYY-MM-DD') AS month, count(i.*)::int n, count(i.*) FILTER (WHERE i.sent)::int sent,
      COALESCE(sum((i.snap->>'inr')::numeric),0)::float inr, COALESCE(sum((i.snap->>'inr')::numeric) FILTER (WHERE i.sent),0)::float sentinr
    FROM ins_months m JOIN ins_invoices i ON i.month = m.month AND i.snap IS NOT NULL WHERE m.status = 'closed' GROUP BY m.month ORDER BY m.month DESC`;
  const last = rows[0];
  return (
    <InsightsShell title="Monthly register" sub="The permanent record of every closed month. It belongs to this area only." actions={<span className="ix-pill">Admin only</span>}>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
        <Stat icon="archive" color="b" label="Closed months" value={String(rows.length)} foot={rows.length ? `${monthLabel(rows[rows.length - 1].month).slice(0, 3)} to ${monthLabel(last.month).slice(0, 8)}` : undefined} />
        <Stat icon="dollar" color="g" label={`Latest month${last ? ' · ' + monthLabel(last.month).slice(0, 3) : ''}`} value={last ? rs(last.inr) : '—'} foot={last ? `${last.n} students` : undefined} />
        <Stat icon="check" color="p" label="Latest invoices sent" value={last ? String(last.sent) : '—'} foot={last ? `of ${last.n}` : undefined} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.9fr) minmax(0,1fr)', gap: 14 }}>
        <div className="uk-card"><h2>Closed months</h2><p>Click a month to see every student: amount, status, sent tick and note.</p>
          <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Month</th><th className="num">Students</th><th className="num">Invoices sent</th><th className="num">Not sent</th><th className="num">Sent (INR)</th><th className="num">Pending (INR)</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={r.month}><td><Link href={`/insights/revenue/report?m=${r.month.slice(0, 7)}`} style={{ display: 'flex', gap: 10, alignItems: 'center', textDecoration: 'none', color: '#10224F', fontWeight: 700 }}><span className="uk-mchip" style={{ background: CH[i % 4][0], color: CH[i % 4][1] }}>{monthLabel(r.month).slice(0, 3).toUpperCase()}</span>{monthLabel(r.month)}</Link></td>
              <td className="num">{r.n}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{r.sent}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{r.n - r.sent}</td><td className="num">{num(r.sentinr)}</td><td className="num">{num(r.inr - r.sentinr)}</td></tr>)}
              {!rows.length && <tr><td colSpan={6} className="muted" style={{ padding: 16 }}>No closed months yet.</td></tr>}</tbody></table></div></div>
        <div className="uk-card" style={{ background: '#EEF3FF' }}><h2>When a month is closed</h2><p>Done by an admin in the Invoicing tracker{u.role === 'admin' ? '' : ' (you have view-only access)'}</p>
          <div className="uk-steps"><div><i style={{ background: '#2A5BD6' }}>1</i>Check the month in the Invoicing tracker.</div><div><i style={{ background: '#10B981' }}>2</i>Click Close month. Every student, amount, status, sent tick and note is frozen into this register.</div><div><i style={{ background: '#F59E0B' }}>3</i>The next month opens with all ticks cleared. Past months never change when exchange rates move.</div></div></div>
      </div>
    </InsightsShell>
  );
}
