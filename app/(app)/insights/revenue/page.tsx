import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Banner, Stat, Donut, Bar } from '@/components/ins/ui';
import { CloseMonth } from '@/components/ins/Close';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, verticalShares, openMonth, monthLabel, istToday, VERTICALS, VCOLOR, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Revenue summary · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const L = (n: number) => '₹' + (n / 100000).toFixed(1) + 'L';
const RT: [string, string][] = [['AUD', '#E4ECFF'], ['GBP', '#DFF6EB'], ['USD', '#FFEBCB'], ['EUR', '#EDE6FF'], ['NZD', '#FFE3E3'], ['CAD', '#DDF1F8']];

export default async function SummaryPage() {
  const u = await requireUser();
  const month = await openMonth(); const ym = month.slice(0, 7);
  const rates = await getRates();
  const all = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers`;
  const sent = await sql<{ customer_id: number }[]>`SELECT customer_id FROM ins_invoices WHERE month = ${month} AND sent`;
  const sentSet = new Set(sent.map((x) => x.customer_id));
  const prev = await sql<{ currency: string; rate: number }[]>`SELECT DISTINCT ON (currency) currency, rate FROM ins_fx WHERE day < ${rates.day ?? istToday()} ORDER BY currency, day DESC`;
  const pmap = Object.fromEntries(prev.map((p) => [p.currency, Number(p.rate)]));
  const closed = await sql<{ month: string; n: number; sent: number; inr: number }[]>`
    SELECT to_char(m.month,'YYYY-MM-DD') AS month, count(i.*) FILTER (WHERE i.snap IS NOT NULL)::int n, count(i.*) FILTER (WHERE i.sent)::int sent, COALESCE(sum((i.snap->>'inr')::numeric),0)::float inr
    FROM ins_months m LEFT JOIN ins_invoices i ON i.month = m.month WHERE m.status = 'closed' GROUP BY m.month ORDER BY m.month DESC LIMIT 3`;
  const mrr = (c: Customer) => inrOf(invoiceOf(c), c.currency, rates.map);
  const act = all.filter((c) => c.status === 'Active');
  const raised = act.filter((c) => sentSet.has(c.id)).length, pending = act.length - raised;
  const tot = act.reduce((s, c) => s + mrr(c), 0);
  const joined = all.filter((c) => (c.start_date ?? '').slice(0, 7) === ym).length, left = all.filter((c) => (c.inactive_date ?? '').slice(0, 7) === ym).length;
  const blank = all.filter((c) => c.status !== 'Inactive' && !c.country).length;
  const dates: Record<string, number> = {}; for (const c of all) if (c.start_date) dates[c.start_date] = (dates[c.start_date] ?? 0) + 1;
  const top = Object.entries(dates).sort((a, b) => b[1] - a[1])[0];
  const byV: Record<string, { n: number; inr: number }> = Object.fromEntries(VERTICALS.map((v) => [v, { n: 0, inr: 0 }]));
  for (const c of act) { const sh = verticalShares(c), fx = rates.map[c.currency] ?? 0; for (const v of VERTICALS) if (sh[v] !== undefined) { byV[v].n++; byV[v].inr += sh[v] * fx; } }
  const vt = VERTICALS.reduce((s, v) => s + byV[v].inr, 0) || 1;
  const pct = act.length ? (raised / act.length) * 100 : 0;
  const mc = ['#E4ECFF', '#DFF6EB', '#EDE6FF'], mt = ['#2A5BD6', '#12875A', '#6B3FD6'];
  const upd = rates.fetchedAt ? new Date(rates.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
  return (
    <div className="uk-home">
      <div>
        <InsightsShell title="Revenue summary" sub={`Customers, MRR and invoicing for the open month, as of ${new Date(istToday() + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}.`}>
          <Banner title={`${monthLabel(month)} is open`} sub={`${raised} of ${act.length} invoices are raised. Close the month once invoicing is done.`} pct={pct}>
            <Link href="/insights/revenue/invoicing">Open invoicing tracker</Link>{u.role === 'admin' && <CloseMonth monthName={monthLabel(month)} />}
          </Banner>
          <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))', marginTop: 0 }}>
            <Stat icon="users" color="b" label="Active students" value={String(act.length)} href="/insights/revenue/customers/all?status=Active" />
            <Stat icon="dollar" color="g" label="Monthly revenue" value={L(tot)} href="/insights/revenue/invoicing" />
            <Stat icon="receipt" color="o" label="Invoices pending" value={String(pending)} href="/insights/revenue/invoicing" />
            <Stat icon="trend" color="p" label="Net joining" value={`${joined - left >= 0 ? '+' : ''}${joined - left}`} href="/insights/revenue/churn" />
          </div>
          <div className="uk-card"><div className="ix-head"><div><h2>Exchange rates</h2><p style={{ margin: 0 }}>Rate of 1 unit in INR</p></div>{rates.day && <span className="uk-tag" style={{ background: '#DFF6EB', color: '#12875A' }}>Rate of {rates.day} · fetched {upd}</span>}</div>
            <div className="uk-rates" style={{ marginTop: 12 }}>{RT.map(([k, bg]) => { const now = rates.map[k], p = pmap[k]; const d = now && p ? now - p : 0; return <div key={k} className="uk-rate" style={{ background: bg }}><small>{k}</small><b>{now ? now.toFixed(2) : '—'}</b>{p ? <em className={d >= 0 ? 'uk-up' : 'uk-dn'}>{d >= 0 ? '▲' : '▼'} {Math.abs(d).toFixed(2)}</em> : <em className="muted">first rate</em>}</div>; })}</div></div>
          <div className="uk-card"><div className="ix-head"><h2>Revenue by vertical</h2><span className="muted">{rs(vt)} across verticals</span></div>
            <div style={{ display: 'flex', gap: 28, alignItems: 'center', marginTop: 10 }}>
              <Donut parts={VERTICALS.map((v) => ({ v: byV[v].inr, color: VCOLOR[v] }))} center={String(act.length)} />
              <div style={{ flex: 1 }}>{VERTICALS.map((v) => <div key={v} style={{ marginBottom: 14 }}><div className="ix-row" style={{ border: 0, padding: '0 0 4px' }}><span><i className="ix-dot" style={{ background: VCOLOR[v] }} /><b>{v}</b> <span className="muted">{byV[v].n} customers</span></span><b>{rs(byV[v].inr)}</b></div><Bar pct={(byV[v].inr / vt) * 100} color={VCOLOR[v]} /></div>)}</div></div></div>
        </InsightsShell>
      </div>
      <aside className="uk-side">
        <h3>This month</h3>
        <h4>To do <Link href="/insights/revenue/invoicing">View all</Link></h4>
        <Link href="/insights/revenue/invoicing" className="uk-todo"><i className="uk-o"><b>{pending}</b><span>TO SEND</span></i><div><b>Invoices still to send</b><small>Open the Invoicing tracker</small></div></Link>
        <Link href="/insights/revenue/customers/all" className="uk-todo"><i className="uk-r"><b>{blank}</b><span>BLANK</span></i><div><b>Customers with no country</b><small>Fix on the Customers page</small></div></Link>
        {top && top[1] > 50 && <Link href="/insights/revenue/customers/all" className="uk-todo"><i className="uk-p"><b>{top[1]}</b><span>{new Date(top[0] + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).toUpperCase()}</span></i><div><b>Share one start date</b><small>Looks like a placeholder</small></div></Link>}
        <h4>Closed months <Link href="/insights/revenue/register">View all</Link></h4>
        {closed.map((c, i) => <div key={c.month} className="uk-todo"><i style={{ background: mc[i % 3], color: mt[i % 3] }}><b>{monthLabel(c.month).slice(0, 3).toUpperCase()}</b><span>{c.month.slice(0, 4)}</span></i><div><b>Revenue {rs(c.inr)}</b><small>{c.n} students, {c.sent} invoices sent</small></div></div>)}
      </aside>
    </div>
  );
}
