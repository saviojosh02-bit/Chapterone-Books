import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import Tracker, { type TRow } from '@/components/ins/Tracker';
import { Banner, Stat, Bar } from '@/components/ins/ui';
import { CloseMonth } from '@/components/ins/Close';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, monthLabel, nextMonth, openMonth, VERTICALS, VCOLOR, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Invoicing tracker · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

export default async function Invoicing() {
  const u = await requireUser();
  const month = await openMonth();
  const rates = await getRates();
  const cs = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers WHERE status IN ('Active','New Admission') ORDER BY cas_id`;
  const inv = await sql<{ customer_id: number; sent: boolean; note: string }[]>`SELECT customer_id, sent, note FROM ins_invoices WHERE month = ${month}`;
  const im = new Map(inv.map((i) => [i.customer_id, i]));
  const rows: (TRow & { c: Customer })[] = cs.map((c) => ({ c, id: c.id, cas_id: c.cas_id, name: c.name, country: c.country, status: c.status, inr: inrOf(invoiceOf(c), c.currency, rates.map), sent: im.get(c.id)?.sent ?? false, note: im.get(c.id)?.note ?? '' }));
  const act = rows.filter((r) => r.status === 'Active'), neu = rows.filter((r) => r.status === 'New Admission');
  const sent = act.filter((r) => r.sent), pend = act.filter((r) => !r.sent);
  const sum = (a: TRow[]) => a.reduce((s, r) => s + r.inr, 0);
  const pct = act.length ? (sent.length / act.length) * 100 : 0, mp = sum(act) ? (sum(sent) / sum(act)) * 100 : 0;
  const pv = VERTICALS.map((v) => { const a = act.filter((r) => r.c.verticals?.[v] === 'Active'); return { v, n: a.length, s: a.filter((r) => r.sent).length }; });
  const mn = monthLabel(month);
  return (
    <InsightsShell title="Invoicing tracker" sub="The open month: who has been invoiced, who is pending and why.">
      <Banner title={`${mn} · Open`} sub={`${sent.length} of ${act.length} invoices are raised. The month stays open until you close it. Nothing resets by itself on the 1st.`} pct={pct}>
        {u.role === 'admin' && <CloseMonth label={`Close month and start ${monthLabel(nextMonth(month)).split(' ')[0]}`} monthName={mn} />}
      </Banner>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 0 }}>
        <Stat icon="users" color="b" label="Active customers" value={String(act.length)} href="/insights/revenue/customers/all?status=Active" />
        <Stat icon="check" color="g" label="Invoices raised" value={String(sent.length)} foot={`${Math.round(pct)}% of customers`} />
        <Stat icon="clock" color="o" label="Invoices pending" value={String(pend.length)} />
        <Stat icon="dollar" color="b" label="Total MRR" value={rs(sum(act))} />
        <Stat icon="dollar" color="g" label="Raised MRR" value={rs(sum(sent))} foot={`${Math.round(mp)}% of MRR`} />
        <Stat icon="dollar" color="o" label="Pending MRR" value={rs(sum(pend))} />
      </div>
      <div className="uk-two">
        <div className="uk-card"><h2>Progress this month</h2>
          <div className="ix-row" style={{ border: 0 }}><b>Customers invoiced</b><b>{sent.length} / {act.length}</b></div><Bar pct={pct} color="#2A5BD6" />
          <div className="ix-row" style={{ border: 0, marginTop: 10 }}><b>MRR invoiced</b><b>{rs(sum(sent))} / {rs(sum(act))}</b></div><Bar pct={mp} color="#10B981" />
          <p style={{ background: '#FFF3DC', color: '#8A5600', borderRadius: 10, padding: '10px 12px', fontSize: 13, marginTop: 16 }}>New admissions: {neu.length} customers, {rs(sum(neu))}, {neu.filter((r) => r.sent).length ? `${neu.filter((r) => r.sent).length} invoiced` : 'none invoiced yet'}</p></div>
        <div className="uk-card"><h2>Pending by vertical</h2>
          <table className="ix-t" style={{ marginTop: 8 }}><thead><tr><th>Vertical</th><th className="num">Customers</th><th className="num">Sent</th><th className="num">Pending</th></tr></thead>
            <tbody>{pv.map((x) => <tr key={x.v}><td><i className="ix-dot" style={{ background: VCOLOR[x.v] }} />{x.v}</td><td className="num">{x.n}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{x.s}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{x.n - x.s}</td></tr>)}</tbody></table></div>
      </div>
      <div className="uk-card"><h2>Invoice tracker</h2><p>Tick when sent. Write a note if it is not.</p>
        <Tracker rows={rows.map(({ c, ...r }) => (void c, r))} admin={u.role === 'admin'} /></div>
    </InsightsShell>
  );
}
