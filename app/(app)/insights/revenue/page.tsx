import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Banner, Stat, Donut, Bar, Cols } from '@/components/ins/ui';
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
  const blank = all.filter((c) => c.status !== 'Inactive' && !c.country).length;
  const dates: Record<string, number> = {}; for (const c of all) if (c.start_date) dates[c.start_date] = (dates[c.start_date] ?? 0) + 1;
  const top = Object.entries(dates).sort((a, b) => b[1] - a[1])[0];
  const nw = all.filter((c) => c.status === 'New Admission'), ina = all.filter((c) => c.status === 'Inactive');
  const sum = (a: Customer[], f: (c: Customer) => number) => a.reduce((s, c) => s + f(c), 0);
  const subj = (c: Customer) => (c.vlines?.length ? c.vlines.reduce((s, l) => s + l.subjects, 0) : c.subjects);
  const actMrr = tot, nwMrr = sum(nw, mrr), actSubj = sum(act, subj), nwSubj = sum(nw, subj);
  const byC: Record<string, { n: number; inr: number }> = {};
  for (const c of act) { const k = c.country || 'No country'; (byC[k] ??= { n: 0, inr: 0 }); byC[k].n++; byC[k].inr += mrr(c); }
  const cRows = Object.entries(byC).sort((a, b) => b[1].inr - a[1].inr);
  const byS: Record<string, { n: number; inr: number }> = {};
  for (const c of act) { const k = subj(c) >= 4 ? '4+' : String(Math.max(1, subj(c))); (byS[k] ??= { n: 0, inr: 0 }); byS[k].n++; byS[k].inr += mrr(c); }
  const sKeys = ['1', '2', '3', '4+'];
  const byV: Record<string, { n: number; inr: number }> = Object.fromEntries(VERTICALS.map((v) => [v, { n: 0, inr: 0 }]));
  for (const c of act) { const sh = verticalShares(c), fx = rates.map[c.currency] ?? 0; for (const v of VERTICALS) if (sh[v] !== undefined) { byV[v].n++; byV[v].inr += sh[v] * fx; } }
  const vt = VERTICALS.reduce((s, v) => s + byV[v].inr, 0) || 1;
  const pct = act.length ? (raised / act.length) * 100 : 0;
  const mc = ['#E4ECFF', '#DFF6EB', '#EDE6FF'], mt = ['#2A5BD6', '#12875A', '#6B3FD6'];
  const upd = rates.fetchedAt ? new Date(rates.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
  return (
    <div className="uk-home">
      <div>
        <InsightsShell title="Revenue summary" sub={`Master data for the open month, as of ${new Date(istToday() + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}.`}>
          <Banner title={`${monthLabel(month)} is open`} sub={`${raised} of ${act.length} invoices are raised. Close the month once invoicing is done.`} pct={pct}>
            <Link href="/insights/revenue/invoicing">Open invoicing tracker</Link>{u.role === 'admin' && <CloseMonth monthName={monthLabel(month)} />}
          </Banner>
          <div className="uk-kpis">
            <Stat icon="users" color="b" label="Active customers" value={String(act.length)} href="/insights/revenue/customers/all?status=Active" />
            <Stat icon="dollar" color="g" label="Current MRR (INR)" value={rs(actMrr)} foot="Active customers only" />
            <Stat icon="trend" color="p" label="Average MRR / active customer" value={rs(act.length ? actMrr / act.length : 0)} />
            <Stat icon="archive" color="o" label="Active subjects" value={String(actSubj)} />
            <Stat icon="clock" color="r" label="Inactive customers" value={String(ina.length)} href="/insights/revenue/customers/all?status=Inactive" />
            <Stat icon="plus" color="b" label={`New admissions · ${monthLabel(month)}`} value={String(nw.length)} href="/insights/revenue/customers/all?status=New%20Admission" />
            <Stat icon="dollar" color="g" label="New admission current MRR (INR)" value={rs(nwMrr)} />
            <Stat icon="archive" color="o" label="New admissions active subjects" value={String(nwSubj)} />
            <Stat icon="receipt" color="p" label="Total MRR (INR)" value={rs(actMrr + nwMrr)} foot="Active + new admissions" />
          </div>
          <div className="uk-sec">
            <div className="uk-card"><div className="ix-head"><h2>MRR by country</h2><span className="muted">Active customers, INR</span></div>
              <div style={{ marginTop: 10 }}>{cRows.map(([k, v]) => <div key={k} className="uk-hbar"><span>{k}</span><Bar pct={(v.inr / (cRows[0]?.[1].inr || 1)) * 100} color="#2A5BD6" /><b>{L(v.inr)}</b></div>)}</div></div>
            <div className="uk-card"><div className="ix-head"><h2>Revenue by number of subjects</h2><span className="muted">Active students, INR</span></div>
              <Cols fmt={L} items={sKeys.map((k) => ({ label: k === '1' ? '1 subject' : `${k} subjects`, value: byS[k]?.inr ?? 0, sub: `${byS[k]?.n ?? 0} students` }))} color="#12875A" /></div>
          </div>
          <div className="uk-sec">
            <div className="uk-card"><h2>Country-wise active customers and MRR</h2>
              <table className="ix-t" style={{ marginTop: 10 }}><thead><tr><th>Country</th><th className="num">Active customers</th><th className="num">MRR (INR)</th><th className="num">Share</th></tr></thead>
                <tbody>{cRows.map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{v.n}</td><td className="num">{rs(v.inr)}</td><td className="num">{actMrr ? ((v.inr / actMrr) * 100).toFixed(1) : '0.0'}%</td></tr>)}
                  <tr className="tot"><td>Total</td><td className="num">{act.length}</td><td className="num">{rs(actMrr)}</td><td className="num">100%</td></tr></tbody></table></div>
            <div className="uk-card"><h2>Vertical activity and rough MRR</h2>
              <table className="ix-t" style={{ marginTop: 10 }}><thead><tr><th>Vertical</th><th className="num">Active students</th><th className="num">Rough MRR (INR)</th><th className="num">Share</th></tr></thead>
                <tbody>{VERTICALS.map((v) => <tr key={v}><td><i className="ix-dot" style={{ background: VCOLOR[v] }} />{v}</td><td className="num">{byV[v].n}</td><td className="num">{rs(byV[v].inr)}</td><td className="num">{((byV[v].inr / vt) * 100).toFixed(1)}%</td></tr>)}
                  <tr className="tot"><td>Total</td><td className="num">{VERTICALS.reduce((s, v) => s + byV[v].n, 0)}</td><td className="num">{rs(vt)}</td><td className="num">100%</td></tr></tbody></table>
              <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>A student in more than one vertical is counted in each; their invoice is split by vertical.</p></div>
          </div>
          <div className="uk-sec">
            <div className="uk-card"><h2>Overall status</h2>
              <table className="ix-t" style={{ marginTop: 10 }}><thead><tr><th>Status</th><th className="num">Customers</th><th className="num">Subjects</th><th className="num">MRR (INR)</th></tr></thead>
                <tbody><tr><td>Active</td><td className="num">{act.length}</td><td className="num">{actSubj}</td><td className="num">{rs(actMrr)}</td></tr>
                  <tr><td>New admission ({monthLabel(month)})</td><td className="num">{nw.length}</td><td className="num">{nwSubj}</td><td className="num">{rs(nwMrr)}</td></tr>
                  <tr><td>Inactive</td><td className="num">{ina.length}</td><td className="num">—</td><td className="num">—</td></tr>
                  <tr className="tot"><td>All customers</td><td className="num">{all.length}</td><td className="num">{actSubj + nwSubj}</td><td className="num">{rs(actMrr + nwMrr)}</td></tr></tbody></table></div>
            <div className="uk-card"><h2>Revenue by vertical</h2>
              <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginTop: 10 }}><Donut parts={VERTICALS.map((v) => ({ v: byV[v].inr, color: VCOLOR[v] }))} center={String(act.length)} />
                <div style={{ flex: 1 }}>{VERTICALS.map((v) => <div key={v} className="ix-row" style={{ border: 0, padding: '4px 0' }}><span><i className="ix-dot" style={{ background: VCOLOR[v] }} />{v}</span><b>{L(byV[v].inr)}</b></div>)}</div></div></div>
          </div>
          <div className="uk-card"><div className="ix-head"><div><h2>Exchange rates</h2><p style={{ margin: 0 }}>Rate of 1 unit in INR</p></div>{rates.day && <span className="uk-tag" style={{ background: '#DFF6EB', color: '#12875A' }}>Rate of {rates.day} · fetched {upd}</span>}</div>
            <div className="uk-rates" style={{ marginTop: 12 }}>{RT.map(([k, bg]) => { const now = rates.map[k], p = pmap[k]; const d = now && p ? now - p : 0; return <div key={k} className="uk-rate" style={{ background: bg }}><small>{k}</small><b>{now ? now.toFixed(2) : '—'}</b>{p ? <em className={d >= 0 ? 'uk-up' : 'uk-dn'}>{d >= 0 ? '▲' : '▼'} {Math.abs(d).toFixed(2)}</em> : <em className="muted">first rate</em>}</div>; })}</div></div>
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
