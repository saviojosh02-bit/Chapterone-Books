import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Banner, Stat } from '@/components/ins/ui';
import { CloseMonth } from '@/components/ins/Close';
import { monthLabel } from '@/lib/insights';
import { openSummary } from '@/lib/insTracker';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Monthly register · Insights · Chapterone Academy' };
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const CH = [['#E4ECFF', '#2A5BD6'], ['#DFF6EB', '#12875A'], ['#EDE6FF', '#6B3FD6'], ['#FFEBCB', '#C47A00']];

export default async function Register() {
  const u = await requireUser();
  const op = await openSummary();
  const rows = await sql<{ month: string; n: number; act: number; nw: number; sent: number; joined: number | null; churned: number | null }[]>`
    SELECT to_char(m.month,'YYYY-MM-DD') AS month, count(i.*)::int n, count(i.*) FILTER (WHERE i.snap->>'status' <> 'New Admission')::int act,
      count(i.*) FILTER (WHERE i.snap->>'status' = 'New Admission')::int nw, count(i.*) FILTER (WHERE i.sent)::int sent,
      max(h.joined) AS joined, max(h.churned) AS churned
    FROM ins_months m JOIN ins_invoices i ON i.month = m.month AND i.snap IS NOT NULL LEFT JOIN ins_history h ON h.month = m.month
    WHERE m.status = 'closed' GROUP BY m.month ORDER BY m.month DESC`;
  const last = rows[0], pct = op.total ? Math.round((op.raised / op.total) * 100) : 0;
    return (
    <InsightsShell title="Monthly register" sub="Every closed month in one place. Click a month for its detailed register." actions={<span className="ix-pill">Admin only</span>}>
      <Banner title={`${op.name} · Open`} sub={`${op.raised} of ${op.total} invoices raised. Closing saves the month here and opens ${op.sum.nextName}.`} pct={pct} split={[{ label: 'Active customers', sent: op.sum.aS, total: op.sum.aN }, { label: 'New admissions', sent: op.sum.nS, total: op.sum.nN }]}>
        {u.role === 'admin' && <CloseMonth label={`Close ${op.name.split(' ')[0]}`} monthName={op.name} sum={op.sum} />}
        <Link href="/insights/revenue/invoicing">Invoicing tracker</Link>
      </Banner>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 14 }}>
        <Stat icon="archive" color="b" label="Closed months" value={String(rows.length)} foot={rows.length ? `${monthLabel(rows[rows.length - 1].month).slice(0, 3)} to ${monthLabel(last.month).slice(0, 8)}` : undefined} />
        <Stat icon="users" color="g" label={`Latest month${last ? ' · ' + monthLabel(last.month).slice(0, 3) : ''}`} value={last ? num(last.n) : '—'} foot={last ? `${num(last.act)} active · ${num(last.nw)} new` : undefined} />
        <Stat icon="check" color="p" label="Latest invoices sent" value={last ? num(last.sent) : '—'} foot={last ? `of ${num(last.n)}` : undefined} />
      </div>
      <div className="uk-card"><h2>Closed months</h2><p>Click a month to open its register: every student with start date, inactive date, sent or not sent, and reason, ready to export. The Internal report tab has the summaries.</p>
        <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Month</th><th className="num">Students</th><th className="num">Active</th><th className="num">New admissions</th><th className="num">Sent</th><th className="num">Not sent</th><th className="num">Joining</th><th className="num">Churn</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.month}><td><Link href={`/insights/revenue/register/${r.month.slice(0, 7)}`} style={{ display: 'flex', gap: 10, alignItems: 'center', textDecoration: 'none', color: '#10224F', fontWeight: 700 }}><span className="uk-mchip" style={{ background: CH[i % 4][0], color: CH[i % 4][1] }}>{monthLabel(r.month).slice(0, 3)}</span>{monthLabel(r.month)}</Link></td>
            <td className="num">{num(r.n)}</td><td className="num">{num(r.act)}</td><td className="num">{num(r.nw)}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{num(r.sent)}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{num(r.n - r.sent)}</td><td className="num">{r.joined ?? '—'}</td><td className="num">{r.churned ?? '—'}</td></tr>)}
            {!rows.length && <tr><td colSpan={8} className="muted" style={{ padding: 16 }}>No closed months yet.</td></tr>}</tbody></table></div></div>
    </InsightsShell>
  );
}
