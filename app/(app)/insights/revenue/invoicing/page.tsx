import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import Tracker, { type TRow } from '@/components/ins/Tracker';
import { Banner, Stat, Bar } from '@/components/ins/ui';
import { CloseMonth } from '@/components/ins/Close';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, monthLabel, nextMonth, openMonth, verticalShares, VERTICALS, VCOLOR, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Invoicing tracker · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
type Inv = { customer_id: number; sent: boolean; skipped: boolean; sent_again: boolean; actual: string | null; note: string };

export default async function Invoicing() {
  const u = await requireUser();
  const month = await openMonth();
  const rates = await getRates();
  const cs = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers WHERE status IN ('Active','New Admission') ORDER BY cas_id`;
  const inv = await sql<Inv[]>`SELECT customer_id, sent, skipped, sent_again, actual, note FROM ins_invoices WHERE month = ${month}`;
  const im = new Map(inv.map((i) => [i.customer_id, i]));
  type Row = TRow & { c: Customer; raised: boolean; billed: number };
  const rows: Row[] = cs.map((c) => {
    const i = im.get(c.id), price = invoiceOf(c), rate = rates.map[c.currency] ?? 0, inr = inrOf(price, c.currency, rates.map);
    const actual = i?.actual == null ? null : Number(i.actual), isNew = c.status === 'New Admission';
    const raised = isNew ? !(i?.skipped ?? false) : (i?.sent ?? false);
    return { c, id: c.id, cas_id: c.cas_id, name: c.name, country: c.country, status: c.status, cur: c.currency, price, rate, inr, sent: i?.sent ?? false, skipped: i?.skipped ?? false, again: i?.sent_again ?? false, actual, note: i?.note ?? '', raised, billed: raised ? (actual == null ? inr : Math.round(actual * rate)) : 0 };
  });
  const act = rows.filter((r) => r.status === 'Active'), neu = rows.filter((r) => r.status === 'New Admission');
  const aS = act.filter((r) => r.raised), aP = act.filter((r) => !r.raised), nS = neu.filter((r) => r.raised), nP = neu.filter((r) => !r.raised), ag = neu.filter((r) => r.again);
  const sum = (a: Row[], f: (r: Row) => number) => a.reduce((s, r) => s + f(r), 0);
  const exp = (r: Row) => r.inr, bil = (r: Row) => r.billed;
  const aT = sum(act, exp), aR = sum(aS, bil), nR = sum(nS, bil), agR = sum(ag, bil);
  const shortRows = [...aS, ...nS].filter((r) => r.inr - r.billed !== 0), shortInr = sum(shortRows, (r) => r.inr - r.billed);
  const aShort = sum(aS, (r) => r.inr - r.billed), nShort = sum(nS, (r) => r.inr - r.billed);
  const noReason = [...aP, ...nP, ...shortRows].filter((r) => !r.note.trim()).length;
  const totalN = act.length + neu.length, totalRaised = aS.length + nS.length;
  const pct = act.length ? (aS.length / act.length) * 100 : 0, mp = aT ? (aR / aT) * 100 : 0, allPct = totalN ? (totalRaised / totalN) * 100 : 0;
  const mn = monthLabel(month), nextName = monthLabel(nextMonth(month));
  const vrow = VERTICALS.map((v) => {
    const a = act.filter((r) => r.c.verticals?.[v] === 'Active'), s = a.filter((r) => r.raised), p = a.filter((r) => !r.raised);
    const sh = (r: Row) => (verticalShares(r.c)[v] ?? 0) * r.rate;
    return { v, n: a.length, s: s.length, p: p.length, si: sum(s, sh), pi: sum(p, sh) };
  });
  const sumP = { aN: act.length, aS: aS.length, aSInr: aR, aPInr: sum(aP, exp), nN: neu.length, nS: nS.length, nSInr: nR, nPInr: sum(nP, exp), nAgain: ag.length, nAgainInr: agR, shortN: shortRows.length, shortInr, noReason, nextName };
  const trow = (label: string, n: number, sent: number, pend: number, ri: number, pi: number, sh: string, bold?: boolean) => <tr style={bold ? { fontWeight: 700 } : undefined}><td>{label}</td><td className="num">{n}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{sent}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{pend}</td><td className="num">{rs(ri)}</td><td className="num">{rs(pi)}</td><td className="num">{sh}</td></tr>;
  return (
    <InsightsShell title="Invoicing tracker">
      <Banner title={`${mn} · Open`} sub="" pct={allPct}>
        {u.role === 'admin' && <CloseMonth label={`Close ${mn.split(' ')[0]}`} monthName={mn} sum={sumP} />}
      </Banner>
      <div className="rv-kgl">Active customers</div>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 0 }}>
        <Stat icon="users" color="b" label="Active customers" value={String(act.length)} href="/insights/revenue/customers/all?status=Active" />
        <Stat icon="check" color="g" label="Invoices raised" value={String(aS.length)} foot={`${Math.round(pct)}% of customers`} />
        <Stat icon="clock" color="o" label="Invoices pending" value={String(aP.length)} />
        <Stat icon="dollar" color="b" label="Total MRR" value={rs(aT)} foot="Active customers only" />
        <Stat icon="dollar" color="g" label="Raised MRR" value={rs(aR)} foot={`${Math.round(mp)}% of MRR`} />
        <Stat icon="dollar" color="o" label="Pending MRR" value={rs(sum(aP, exp))} />
      </div>
      <div className="rv-kgl">New admissions · {mn}</div>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 0 }}>
        <Stat icon="users" color="b" label="New admissions" value={String(neu.length)} href="/insights/revenue/customers/all?status=New%20Admission" />
        <Stat icon="check" color="g" label="Invoices raised" value={String(nS.length)} foot={rs(nR)} />
        <Stat icon="clock" color="o" label="Not raised" value={String(nP.length)} foot={nP.length ? `${rs(sum(nP, exp))} · reason needed` : 'None'} />
      </div>
      <div className="rv-kgl">Total raised so far</div>
      <div className="uk-card" style={{ marginBottom: 14 }}><table className="ix-t"><thead><tr><th></th><th className="num">Customers</th><th className="num">Invoices raised</th><th className="num">Pending</th><th className="num">Raised MRR</th><th className="num">Pending MRR</th><th className="num">Short-billed</th></tr></thead>
        <tbody>
          {trow('Active customers', act.length, aS.length, aP.length, aR, sum(aP, exp), aShort ? rs(aShort) : '—')}
          {trow('New admissions', neu.length, nS.length, nP.length, nR, sum(nP, exp), nShort ? rs(nShort) : '—')}
          <tr><td>New admissions · sent again</td><td className="num">{ag.length}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{ag.length}</td><td className="num">0</td><td className="num">{rs(agR)}</td><td className="num">₹0</td><td className="num">—</td></tr>
          {trow('Total raised so far', totalN, totalRaised + ag.length, aP.length + nP.length, aR + nR + agR, sum(aP, exp) + sum(nP, exp), rs(shortInr), true)}
        </tbody></table>
        <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }}>Short-billed: invoices raised for less than the full MRR. {shortRows.length ? `${shortRows.length} invoices · ${rs(shortInr)} short, reasons are in the tracker.` : 'None so far.'}</p></div>
      <div className="uk-two">
        <div className="uk-card"><h2>Progress this month</h2>
          <div className="ix-row" style={{ border: 0 }}><b>Active customers invoiced</b><b>{aS.length} / {act.length}</b></div><Bar pct={pct} color="#2A5BD6" />
          <div className="ix-row" style={{ border: 0, marginTop: 10 }}><b>Active MRR invoiced</b><b>{rs(aR)} / {rs(aT)}</b></div><Bar pct={mp} color="#10B981" /></div>
        <div className="uk-card"><h2>By vertical</h2><p>Active customers. A student in more than one vertical counts in each.</p>
          <table className="ix-t" style={{ marginTop: 8 }}><thead><tr><th>Vertical</th><th className="num">Customers</th><th className="num">Invoiced</th><th className="num">Pending</th><th className="num">MRR invoiced</th><th className="num">MRR pending</th></tr></thead>
            <tbody>{vrow.map((x) => <tr key={x.v}><td><i className="ix-dot" style={{ background: VCOLOR[x.v] }} />{x.v}</td><td className="num">{x.n}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{x.s}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{x.p}</td><td className="num">{rs(x.si)}</td><td className="num">{rs(x.pi)}</td></tr>)}</tbody></table></div>
      </div>
      <div className="uk-card"><h2>Invoice tracker</h2>
        <Tracker rows={rows.map(({ c, raised, billed, ...r }) => (void c, void raised, void billed, r))} admin={u.role === 'admin'} /></div>
    </InsightsShell>
  );
}
