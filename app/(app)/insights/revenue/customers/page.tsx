import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell, { Tiles } from '@/components/InsightsShell';
import { Bar } from '@/components/ins/ui';
import { VERTICALS, VCOLOR, getRates, istToday, invoiceOf, inrOf, monthLabel, CUSTOMER_COLS, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Customers · Insights · Chapterone Academy' };
const BG: Record<string, string> = { Connectadot: '#E4ECFF', Clefverse: '#FFEFD3', Artico: '#DFF6EB', Pitone: '#EDE6FF' };

export default async function CustomersPage() {
  const u = await requireUser();
  const rates = await getRates();
  const [c] = await sql<{ active: number; newa: number; inactive: number; total: number }[]>`
    SELECT count(*) FILTER (WHERE status='Active')::int active, count(*) FILTER (WHERE status='New Admission')::int newa,
           count(*) FILTER (WHERE status='Inactive')::int inactive, count(*)::int total FROM ins_customers`;
  const vc = await sql<{ v: string; n: number }[]>`
    SELECT k v, count(*)::int n FROM ins_customers, jsonb_each_text(verticals) AS e(k, val) WHERE status = 'Active' AND val = 'Active' GROUP BY k`;
  const vmap = Object.fromEntries(vc.map((x) => [x.v, x.n]));
  const mlabel = monthLabel(`${istToday().slice(0, 7)}-01`);
  const nw = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers WHERE status='New Admission' ORDER BY start_date DESC NULLS LAST, cas_id LIMIT 6`;
  const admin = u.role === 'admin'; const pct = (n: number) => `${Math.round((n / (c.total || 1)) * 100)}% of all`;
  return (
    <InsightsShell title="Customers" actions={admin ? <><Link className="btn" href="/insights/revenue/customers/new">＋ Add customer</Link></> : undefined}>
      <Tiles items={[['All customers', c.total.toLocaleString('en-IN'), 'Active, new and inactive', 'b', undefined, '/insights/revenue/customers/all'], ['Active students', String(c.active), pct(c.active), 'g', undefined, '/insights/revenue/customers/all?status=Active'], ['New admissions', String(c.newa), mlabel, 'o', 'plus', '/insights/revenue/customers/all?status=New%20Admission'], ['Inactive', String(c.inactive), pct(c.inactive), 'r', undefined, '/insights/revenue/customers/all?status=Inactive']]} />
      <div className="uk-card"><h2>Active students by vertical</h2>
        <div className="uk-vcards" style={{ marginTop: 12 }}>{VERTICALS.map((v) => <Link key={v} href={`/insights/revenue/customers/all?status=Active&vertical=${v}`} className="uk-vc" style={{ background: BG[v] }}><small><i className="ix-dot" style={{ background: VCOLOR[v] }} />{v}</small><b>{vmap[v] ?? 0}</b><span>active students</span><Bar pct={((vmap[v] ?? 0) / (c.active || 1)) * 100} color={VCOLOR[v]} /></Link>)}</div></div>
      <div className="uk-card"><div className="ix-head"><h2>New admissions · {mlabel.split(' ')[0]}</h2><Link className="ix-pill" href="/insights/revenue/customers/all?status=New%20Admission">View all</Link></div>
        <div className="table-wrap" style={{ marginTop: 10 }}><table className="ix-t"><thead><tr><th>Student</th><th>Start date</th><th>Verticals</th><th className="num">Invoice (INR)</th></tr></thead>
          <tbody>{nw.map((x) => <tr key={x.id}><td><b>{x.cas_id}</b> · {x.name}</td><td>{x.start_date ?? '—'}</td><td>{VERTICALS.filter((v) => x.verticals?.[v] === 'Active').map((v) => <span key={v} className="ix-vt"><i className="ix-dot" style={{ background: VCOLOR[v] }} />{v}</span>)}</td><td className="num">₹{inrOf(invoiceOf(x), x.currency, rates.map).toLocaleString('en-IN')}</td></tr>)}
            {!nw.length && <tr><td colSpan={4} className="muted" style={{ padding: 16 }}>No new admissions.</td></tr>}</tbody></table></div>
        {admin && <div className="uk-banner" style={{ margin: '16px 0 0', padding: '18px 22px' }}><div><h2 style={{ fontSize: 18, margin: '0 0 4px' }}>When {mlabel.split(' ')[0]} is finished</h2><p style={{ margin: 0 }}>Move the {c.newa} new admissions to Active. The next month then starts with a fresh new admissions list. Nothing moves by itself.</p></div><div className="uk-bacts"><Link href="/insights/revenue/customers/move">Move {c.newa} to Active</Link></div></div>}
      </div>
    </InsightsShell>
  );
}
