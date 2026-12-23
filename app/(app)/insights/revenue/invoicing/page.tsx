import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import Tracker, { type TRow } from '@/components/ins/Tracker';
import { Ring, Stat, Bar } from '@/components/ins/ui';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, istToday, monthLabel, nextMonth, openMonth, verticalShares, VERTICALS, VCOLOR, type Customer } from '@/lib/insights';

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
  // Last closed month, for the side panel: how it finished, and what this month needs to beat it.
  const [lm] = await sql<{ mo: string; n: number; sent: number; sent_inr: string; short_inr: string; joined: number | null; churned: number | null }[]>`
    SELECT to_char(m.month,'YYYY-MM-DD') mo, count(i.*)::int n, count(i.*) FILTER (WHERE i.sent)::int sent,
      COALESCE(sum((i.snap->>'inr')::numeric) FILTER (WHERE i.sent),0) sent_inr, COALESCE(sum((i.snap->>'inr')::numeric) FILTER (WHERE NOT i.sent),0) short_inr,
      max(h.joined) joined, max(h.churned) churned
    FROM ins_months m JOIN ins_invoices i ON i.month = m.month AND i.snap IS NOT NULL LEFT JOIN ins_history h ON h.month = m.month
    WHERE m.status = 'closed' GROUP BY m.month ORDER BY m.month DESC LIMIT 1`;
  const today = istToday(), ym = month.slice(0, 7), dim = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
  const daysLeft = today.slice(0, 7) === ym ? dim - Number(today.slice(8, 10)) + 1 : today.slice(0, 7) > ym ? 0 : dim;
  const lmPct = lm && lm.n ? (lm.sent / lm.n) * 100 : 0, lmName = lm ? monthLabel(lm.mo) : '';
  const toBeat = lm ? Math.max(0, Math.ceil((lmPct / 100) * totalN) - totalRaised) : 0, perDay = daysLeft > 0 ? Math.ceil(toBeat / daysLeft) : toBeat;
  const cheer = !lm ? '' : allPct >= lmPct ? `You are already ahead of ${lmName.split(' ')[0]}'s ${Math.round(lmPct)}%. Keep going!` : daysLeft > 0 ? `${perDay} invoice${perDay === 1 ? '' : 's'} a day beats ${lmName.split(' ')[0]}'s ${Math.round(lmPct)}%. You can do it.` : `${toBeat} more invoices would have beaten ${lmName.split(' ')[0]}.`;
  const vrow = VERTICALS.map((v) => {
    const a = act.filter((r) => r.c.verticals?.[v] === 'Active'), s = a.filter((r) => r.raised), p = a.filter((r) => !r.raised);
    const sh = (r: Row) => (verticalShares(r.c)[v] ?? 0) * r.rate;
    return { v, n: a.length, s: s.length, p: p.length, si: sum(s, sh), pi: sum(p, sh) };
  });
  const trow = (label: string, n: number, sent: number, pend: number, ri: number, pi: number, sh: string, bold?: boolean) => <tr style={bold ? { fontWeight: 700 } : undefined}><td>{label}</td><td className="num">{n}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{sent}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{pend}</td><td className="num">{rs(ri)}</td><td className="num">{rs(pi)}</td><td className="num">{sh}</td></tr>;
  return (
    <InsightsShell title="Invoicing tracker">
      <div className="uk-trk"><div className="uk-main">
      <div className="uk-grp"><h2>Active customers</h2>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', margin: 0 }}>
        <Stat icon="users" color="b" label="Active customers" value={String(act.length)} href="/insights/revenue/customers/all?status=Active" />
        <Stat icon="check" color="g" label="Invoices raised" value={String(aS.length)} />
        <Stat icon="clock" color="o" label="Invoices pending" value={String(aP.length)} />
        <Stat icon="dollar" color="b" label="Total MRR" value={rs(aT)} />
        <Stat icon="dollar" color="g" label="Raised MRR" value={rs(aR)} />
        <Stat icon="dollar" color="o" label="Pending MRR" value={rs(sum(aP, exp))} />
      </div></div>
      <div className="uk-grp"><h2>New admissions · {mn}</h2>
      <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', margin: 0 }}>
        <Stat icon="users" color="b" label="New admissions" value={String(neu.length)} href="/insights/revenue/customers/all?status=New%20Admission" />
        <Stat icon="check" color="g" label="Invoices raised" value={String(nS.length)} foot={rs(nR)} />
        <Stat icon="clock" color="o" label="Not raised" value={String(nP.length)} foot={nP.length ? `${rs(sum(nP, exp))} · reason needed` : 'None'} />
      </div></div>
      <div className="uk-card" style={{ marginBottom: 14 }}><h2>Total raised so far</h2><table className="ix-t"><thead><tr><th></th><th className="num">Customers</th><th className="num">Invoices raised</th><th className="num">Pending</th><th className="num">Raised MRR</th><th className="num">Pending MRR</th><th className="num">Short-billed</th></tr></thead>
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
      </div>
      <aside className="uk-rail"><div className="uk-ringcard"><Ring pct={allPct} /><b>{totalRaised} of {totalN}</b><small>invoices raised in {mn}</small></div>
        <div className="uk-rcard"><small>Days left in {mn.split(' ')[0]}</small><b>{daysLeft}</b>{daysLeft > 0 && <em>{rs(sum(aP, exp) + sum(nP, exp))} still to raise</em>}{cheer && <p>{cheer}</p>}</div>
        {lm && <div className="uk-rcard"><small>Last month · {lmName.split(' ')[0]}</small><b>{Math.round(lmPct)}% raised</b><Bar pct={lmPct} color="#2A5BD6" />
          <div className="uk-rr"><span>Invoices sent</span><b>{lm.sent} of {lm.n}</b></div><div className="uk-rr"><span>Sent value</span><b>{rs(Number(lm.sent_inr))}</b></div><div className="uk-rr"><span>Not sent</span><b>{lm.n - lm.sent} · {rs(Number(lm.short_inr))}</b></div>
          {lm.joined != null && <><div className="uk-rr"><span>Joined</span><b>{lm.joined}</b></div><div className="uk-rr"><span>Churned</span><b>{lm.churned}</b></div></>}
          <div className="uk-rr"><span>{mn.split(' ')[0]} so far</span><b>{Math.round(allPct)}%</b></div></div>}
      </aside>
      </div>
    </InsightsShell>
  );
}
