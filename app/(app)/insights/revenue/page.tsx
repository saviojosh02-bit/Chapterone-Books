import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Donut, Cols } from '@/components/ins/ui';
import MonthRevenue, { type MRow } from '@/components/ins/MonthRevenue';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, verticalShares, openMonth, monthLabel, VERTICALS, VCOLOR, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Revenue summary · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const L = (n: number) => '₹' + (n / 100000).toFixed(1) + 'L';
const RT = ['AUD', 'GBP', 'USD', 'EUR', 'NZD', 'CAD'], RB = ['#E4ECFF', '#DFF6EB', '#FFEBCB', '#EDE6FF', '#FFE3E3', '#DDF1F8'];

function Pill({ cur, prev }: { cur: number; prev: number }) {
  if (!(prev > 0)) return null;
  const d = ((cur - prev) / prev) * 100;
  return <span className={`rv-dp ${d >= 0 ? 'up' : 'dn'}`}>{d >= 0 ? '▲' : '▼'} {Math.abs(d).toFixed(2)}%</span>;
}
function Kc({ t, v, pill, hi, foot, href }: { t: string; v: string; pill?: React.ReactNode; hi?: boolean; foot?: string; href?: string }) {
  const inner = <><div className="rv-kt"><span>{t}</span><i>↗</i></div><div className="rv-kv">{v}{pill}</div><small>{foot}</small></>;
  return href ? <Link href={href} className={`rv-kc${hi ? ' hi' : ''}`}>{inner}</Link> : <div className={`rv-kc${hi ? ' hi' : ''}`}>{inner}</div>;
}

export default async function SummaryPage() {
  await requireUser();
  const month = await openMonth(); const ym = month.slice(0, 7);
  const rates = await getRates();
  const all = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers`;
  const hist = await sql<MRow[]>`
    SELECT to_char(m.month,'YYYY-MM') AS ym,
      count(*) FILTER (WHERE COALESCE(i.snap->>'status','') <> 'New Admission')::int AS es, count(*) FILTER (WHERE i.snap->>'status' = 'New Admission')::int AS ns,
      COALESCE(sum((i.snap->>'inr')::numeric) FILTER (WHERE COALESCE(i.snap->>'status','') <> 'New Admission'),0)::float AS em,
      COALESCE(sum((i.snap->>'inr')::numeric) FILTER (WHERE i.snap->>'status' = 'New Admission'),0)::float AS nm, false AS open
    FROM ins_months m JOIN ins_invoices i ON i.month = m.month AND i.snap IS NOT NULL WHERE m.status = 'closed' GROUP BY m.month ORDER BY m.month`;
  const mrr = (c: Customer) => inrOf(invoiceOf(c), c.currency, rates.map);
  const subj = (c: Customer) => (c.vlines?.length ? c.vlines.reduce((s, l) => s + l.subjects, 0) : c.subjects);
  const sum = (a: Customer[], f: (c: Customer) => number) => a.reduce((s, c) => s + f(c), 0);
  const act = all.filter((c) => c.status === 'Active'), nw = all.filter((c) => c.status === 'New Admission'), ina = all.filter((c) => c.status === 'Inactive');
  const am = sum(act, mrr), nm = sum(nw, mrr), tot = am + nm, as = sum(act, subj), ns = sum(nw, subj), lost = sum(ina, mrr);
  const last = hist.filter((h) => h.ym < ym).at(-1);
  // Churn since the last closed month: students billed in that month who are Inactive now (live status).
  const [churn] = last ? await sql<{ n: number; inr: number }[]>`
    SELECT count(*)::int n, COALESCE(sum((i.snap->>'inr')::numeric),0)::float inr FROM ins_invoices i JOIN ins_customers c ON c.id = i.customer_id
    WHERE i.month = ${last.ym + '-01'}::date AND i.snap IS NOT NULL AND c.status = 'Inactive'` : [{ n: 0, inr: 0 }];
  const lastTotal = last ? last.em + last.nm : 0, lastBilled = last ? last.es + last.ns : 0, keptMrr = lastTotal - churn.inr, keptN = lastBilled - churn.n, keptAvg = keptN > 0 ? keptMrr / keptN : 0, ln = last ? monthLabel(`${last.ym}-01`).split(' ')[0] : '';
  const rows: MRow[] = [...hist.filter((h) => h.ym !== ym), { ym, es: act.length, ns: nw.length, em: am, nm, open: true }];
  const mn = monthLabel(month);
  const foot = (s: string) => (last ? `This month vs ${ln}` : s);
  const avg = act.length ? am / act.length : 0;

  const byC: Record<string, { a: number; m: number; i: number; l: number }> = {};
  const g = (k: string) => (byC[k] ??= { a: 0, m: 0, i: 0, l: 0 });
  for (const c of act) { const x = g(c.country || 'No country'); x.a++; x.m += mrr(c); }
  for (const c of ina) { const x = g(c.country || 'No country'); x.i++; x.l += mrr(c); }
  const cRows = Object.entries(byC).sort((a, b) => b[1].m - a[1].m);
  const T = cRows.reduce((s, [, v]) => ({ a: s.a + v.a, m: s.m + v.m, i: s.i + v.i, l: s.l + v.l }), { a: 0, m: 0, i: 0, l: 0 });
  const cq = (k: string, tot?: boolean) => (tot ? '' : `&country=${k === 'No country' ? 'none' : encodeURIComponent(k)}`);
  const crow = (k: string, v: typeof T, tot?: boolean) => <tr key={k} className={tot ? 'rv-tot' : ''}><td><Link href={tot ? A : `${A}?status=Active${cq(k)}`} style={{ color: 'inherit' }}>{k}</Link></td><td className="num"><Link href={`${A}?status=Active${cq(k, tot)}`} style={{ color: 'inherit' }}>{v.a}</Link></td><td className="num">{rs(v.m)}</td><td className="num">{rs(v.a ? v.m / v.a : 0)}</td><td className="num"><Link href={`${A}?status=Inactive${cq(k, tot)}`} style={{ color: 'inherit' }}>{v.i}</Link></td><td className="num">{rs(v.l)}</td><td className="num">{v.a + v.i ? ((v.a / (v.a + v.i)) * 100).toFixed(1) : '0.0'}%</td></tr>;

  const byS: Record<string, { n: number; inr: number }> = {};
  for (const c of act) { const s = subj(c), k = s >= 4 ? '4+' : String(Math.max(1, s)); (byS[k] ??= { n: 0, inr: 0 }); byS[k].n++; byS[k].inr += mrr(c); }
  const byV: Record<string, { n: number; inr: number }> = Object.fromEntries(VERTICALS.map((v) => [v, { n: 0, inr: 0 }]));
  for (const c of act) { const sh = verticalShares(c), fx = rates.map[c.currency] ?? 0; for (const v of VERTICALS) if (sh[v] !== undefined) { byV[v].n++; byV[v].inr += sh[v] * fx; } }
  const vt = VERTICALS.reduce((s, v) => s + byV[v].inr, 0) || 1;
  const upd = rates.fetchedAt ? new Date(rates.fetchedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }) : '';
  const A = '/insights/revenue/customers/all';
  return (
    <InsightsShell title="Revenue summary">
      <div className="rv-dash">
        <div className="rv-kgrid">
          <div className="rv-kgl">Active students</div>
          <Kc t="Active customers" v={String(act.length)} pill={<Pill cur={act.length} prev={lastBilled} />} foot={last ? `vs ${lastBilled} billed in ${ln} · ${churn.n} churned` : 'Status Active'} href={`${A}?status=Active`} />
          <Kc t="Active subjects" v={String(as)} foot="Across active customers" href={`${A}?status=Active`} />
          <Kc t="Current MRR (INR)" v={rs(am)} pill={<Pill cur={am} prev={keptMrr} />} foot={last ? `vs ${ln} students still active` : 'Active customers only'} href={`${A}?status=Active`} />
          <div className="rv-kgl">New admissions · {mn}</div>
          <Kc t="New admissions" v={String(nw.length)} foot={mn} href={`${A}?status=New%20Admission`} />
          <Kc t="New admissions active subjects" v={String(ns)} foot={mn} href={`${A}?status=New%20Admission`} />
          <Kc t="New admission current MRR (INR)" v={rs(nm)} foot={mn} href={`${A}?status=New%20Admission`} />
          <div className="rv-kgl">Overall</div>
          <Kc t="Total MRR (INR)" v={rs(tot)} pill={<Pill cur={tot} prev={lastTotal} />} hi foot={foot('Current MRR + new admission MRR')} href={A} />
          <Kc t="Average MRR / active customer" v={rs(avg)} pill={<Pill cur={avg} prev={keptAvg} />} foot={last ? `vs ${ln} students still active` : 'Current MRR ÷ active customers'} href={`${A}?status=Active`} />
          <Kc t="Inactive customers" v={String(ina.length)} foot={last ? `${churn.n} churned since ${ln} · ${rs(churn.inr)}/mo` : `${rs(lost)}/mo lost`} href={`${A}?status=Inactive`} />
        </div>
        <div className="uk-card rv-side"><div className="ix-head"><h2>Revenue by vertical</h2><span className="muted">Active, rough MRR</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'center', marginTop: 16 }}>
            <Donut parts={VERTICALS.map((v) => ({ v: byV[v].inr, color: VCOLOR[v] }))} center={String(act.length)} />
            <div style={{ width: '100%' }}>{VERTICALS.map((v) => <Link key={v} href={`${A}?status=Active&vertical=${v}`} className="ix-row" style={{ border: 0, padding: '6px 0', color: 'inherit', textDecoration: 'none' }}><span><i className="ix-dot" style={{ background: VCOLOR[v] }} />{v}</span><b>{L(byV[v].inr)}</b></Link>)}</div></div></div>
      </div>
      <MonthRevenue rows={rows} openYm={ym} />
      <div className="uk-card"><h2>Country-wise active customers and MRR</h2>
        <div className="table-wrap"><table className="ix-t" style={{ width: '100%', marginTop: 10 }}><thead><tr><th>Country</th><th className="num">Active customers</th><th className="num">MRR (INR)</th><th className="num">ARPU (INR/mo)</th><th className="num">Inactive students</th><th className="num">Inactive rev. lost (INR/mo)</th><th className="num">Active rate %</th></tr></thead>
          <tbody>{cRows.map(([k, v]) => crow(k, v))}{crow('Total', T, true)}</tbody></table></div></div>
      <div className="rv-two">
        <div className="uk-card"><h2>Revenue by number of subjects</h2>
          <Cols fmt={L} color="#2A5BD6" items={['1', '2', '3', '4+'].map((k) => ({ label: k === '1' ? '1 subject' : `${k} subjects`, value: byS[k]?.inr ?? 0, sub: `${byS[k]?.n ?? 0} students`, href: `${A}?status=Active&subjects=${encodeURIComponent(k)}` }))} /></div>
        <div className="uk-card"><h2>Vertical activity and rough MRR</h2>
          <div className="table-wrap"><table className="ix-t" style={{ width: '100%', marginTop: 10 }}><thead><tr><th>Vertical</th><th className="num">Active students</th><th className="num">Rough MRR (INR)</th><th className="num">Share</th></tr></thead>
            <tbody>{VERTICALS.map((v) => <tr key={v}><td><Link href={`${A}?status=Active&vertical=${v}`} style={{ color: 'inherit' }}><i className="ix-dot" style={{ background: VCOLOR[v] }} />{v}</Link></td><td className="num"><Link href={`${A}?status=Active&vertical=${v}`} style={{ color: 'inherit' }}>{byV[v].n}</Link></td><td className="num">{rs(byV[v].inr)}</td><td className="num">{((byV[v].inr / vt) * 100).toFixed(1)}%</td></tr>)}
              <tr className="rv-tot"><td>Total</td><td className="num">{VERTICALS.reduce((s, v) => s + byV[v].n, 0)}</td><td className="num">{rs(vt)}</td><td className="num">100%</td></tr></tbody></table></div></div>
      </div>
      <div className="rv-two">
        <div className="uk-card"><h2>Overall status</h2>
          <div className="table-wrap"><table className="ix-t" style={{ width: '100%', marginTop: 10 }}><thead><tr><th>Status</th><th className="num">Customers</th><th className="num">Subjects</th><th className="num">MRR (INR)</th></tr></thead>
            <tbody><tr><td><Link href={`${A}?status=Active`} style={{ color: 'inherit' }}>Active</Link></td><td className="num">{act.length}</td><td className="num">{as}</td><td className="num">{rs(am)}</td></tr>
              <tr><td><Link href={`${A}?status=New%20Admission`} style={{ color: 'inherit' }}>New admission ({mn})</Link></td><td className="num">{nw.length}</td><td className="num">{ns}</td><td className="num">{rs(nm)}</td></tr>
              <tr><td><Link href={`${A}?status=Inactive`} style={{ color: 'inherit' }}>Inactive</Link></td><td className="num">{ina.length}</td><td className="num">—</td><td className="num">—</td></tr>
              <tr className="rv-tot"><td><Link href={A} style={{ color: 'inherit' }}>All customers</Link></td><td className="num">{all.length}</td><td className="num">{as + ns}</td><td className="num">{rs(tot)}</td></tr></tbody></table></div></div>
        <div className="uk-card"><div className="ix-head"><h2>Exchange rates</h2>{rates.day && <span className="uk-tag" style={{ background: '#DFF6EB', color: '#12875A' }}>Updated {upd} IST</span>}</div>
          <div className="uk-rates" style={{ marginTop: 12, gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>{RT.map((k, i) => <div key={k} className="uk-rate" style={{ background: RB[i] }}><small>{k}</small><b>{rates.map[k] ? rates.map[k].toFixed(2) : '—'}</b></div>)}</div></div>
      </div>
    </InsightsShell>
  );
}
