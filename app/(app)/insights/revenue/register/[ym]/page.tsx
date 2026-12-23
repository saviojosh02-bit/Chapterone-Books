import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Stat } from '@/components/ins/ui';
import RegisterMonthTable, { type RegRow } from '@/components/ins/RegisterMonthTable';
import { monthLabel, VERTICALS } from '@/lib/insights';

export const dynamic = 'force-dynamic';
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const dmy = (d: string | null) => (d ? d.slice(8, 10) + '-' + d.slice(5, 7) + '-' + d.slice(0, 4) : '');
type R = { sent: boolean; note: string; snap: Record<string, unknown>; start_date: string | null; inactive_date: string | null; cstatus: string | null; ccur: string | null };

export default async function RegisterMonth({ params }: { params: Promise<{ ym: string }> }) {
  const u = await requireUser();
  if (u.role !== 'admin') redirect('/insights/revenue');
  const { ym } = await params;
  if (!/^\d{4}-\d{2}$/.test(ym)) notFound();
  const [mo] = await sql<{ status: string }[]>`SELECT status FROM ins_months WHERE month = ${ym + '-01'}::date`;
  if (!mo || mo.status !== 'closed') notFound();
  const data = await sql<R[]>`
    SELECT i.sent, i.note, i.snap, c.start_date::text, c.inactive_date::text, c.status AS cstatus, c.currency AS ccur
    FROM ins_invoices i LEFT JOIN ins_customers c ON c.id = i.customer_id WHERE i.month = ${ym + '-01'}::date AND i.snap IS NOT NULL ORDER BY i.snap->>'cas_id'`;
  const [h] = await sql<{ joined: number; churned: number }[]>`SELECT joined, churned FROM ins_history WHERE month = ${ym + '-01'}::date`;
  const nav = await sql<{ ym: string }[]>`SELECT to_char(month,'YYYY-MM') ym FROM ins_months WHERE status='closed' ORDER BY month`;
  const ix = nav.findIndex((x) => x.ym === ym), prev = nav[ix - 1]?.ym, next = nav[ix + 1]?.ym;
  const rows: RegRow[] = data.map((r) => {
    const s = r.snap as { cas_id: string; name: string; country: string | null; currency: string; invoice: number; inr: number; status: string; verticals?: Record<string, string>; billed?: number; short?: number; sent_again?: boolean };
    return { cas: s.cas_id, name: s.name, type: s.status === 'New Admission' ? 'New admission' : 'Active', start: dmy(r.start_date), inactive: dmy(r.inactive_date), status: r.cstatus ?? 'Removed', country: s.country ?? '', currency: s.currency, verticals: VERTICALS.filter((v) => s.verticals?.[v] === 'Active').join(', '), invoice: s.invoice == null ? null : Number(s.invoice), inr: Number(s.inr) || 0, sent: r.sent, billed: s.billed == null ? (r.sent ? Number(s.inr) || 0 : 0) : Number(s.billed) || 0, short: Number(s.short) || 0, again: !!s.sent_again, reason: r.note.trim() };
  });
  const ex = rows.filter((r) => r.type === 'Active'), nw = rows.filter((r) => r.type !== 'Active');
  const label = monthLabel(`${ym}-01`);
  return (
    <InsightsShell title={`${label} · register`} sub="Every student of this closed month. Filter it, then export exactly what you see."
      actions={<><Link className="ix-pill" href="/insights/revenue/register">← Monthly register</Link>{prev && <Link className="ix-pill" href={`/insights/revenue/register/${prev}`}>‹ {monthLabel(`${prev}-01`).slice(0, 3)}</Link>}{next && <Link className="ix-pill" href={`/insights/revenue/register/${next}`}>{monthLabel(`${next}-01`).slice(0, 3)} ›</Link>}<Link className="ix-pill" href={`/insights/revenue/report?fy=${Number(ym.slice(5)) >= 4 ? ym.slice(0, 4) : Number(ym.slice(0, 4)) - 1}&m=${Number(ym.slice(5))}`}>Internal report</Link></>}>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(6,minmax(0,1fr))', marginTop: 0 }}>
        <Stat icon="users" color="b" label="Active students" value={num(ex.length)} />
        <Stat icon="plus" color="g" label="New admissions" value={num(nw.length)} />
        <Stat icon="check" color="g" label="Invoices sent" value={num(rows.filter((r) => r.sent).length)} foot={`₹${num(rows.filter((r) => r.sent).reduce((s, r) => s + r.inr, 0))}`} />
        <Stat icon="clock" color="o" label="Not sent" value={num(rows.filter((r) => !r.sent).length)} foot={`₹${num(rows.filter((r) => !r.sent).reduce((s, r) => s + r.inr, 0))}`} />
        <Stat icon="plus" color="g" label="Joining" value={h ? String(h.joined) : '—'} />
        <Stat icon="users" color="o" label="Churn" value={h ? String(h.churned) : '—'} />
      </div>
      <RegisterMonthTable rows={rows} label={label} verticals={[...VERTICALS]} ym={ym} />
    </InsightsShell>
  );
}
