import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { Tiles } from '@/components/InsightsShell';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, istToday, VERTICALS, VCOLOR, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Joining and churn · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default async function ChurnPage({ searchParams }: { searchParams: Promise<{ y?: string; from?: string; to?: string; v?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const now = istToday(); const year = Number(sp.y) || Number(now.slice(0, 4));
  const cur = Number(now.slice(5, 7));
  const to = Math.min(12, Math.max(1, Number(sp.to) || (year === Number(now.slice(0, 4)) ? cur : 12)));
  const from = Math.min(to, Math.max(1, Number(sp.from) || to));
  const vf = VERTICALS.includes(sp.v as never) ? (sp.v as string) : '';
  const rates = await getRates();
  const all = (await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers`).filter((c) => !vf || c.verticals?.[vf] === 'Active');
  const mrr = (c: Customer) => inrOf(invoiceOf(c), c.currency, rates.map);
  const key = (m: number) => `${year}-${String(m).padStart(2, '0')}`;
  const join = (m: number) => all.filter((c) => (c.start_date ?? '').slice(0, 7) === key(m));
  const churn = (m: number) => all.filter((c) => (c.inactive_date ?? '').slice(0, 7) === key(m));
  let jn = 0, ch = 0, jm = 0, cm = 0;
  for (let m = from; m <= to; m++) { jn += join(m).length; ch += churn(m).length; jm += join(m).reduce((s, c) => s + mrr(c), 0); cm += churn(m).reduce((s, c) => s + mrr(c), 0); }
  const start = Math.max(1, to - 5); const series = Array.from({ length: to - start + 1 }, (_, i) => start + i).map((m) => ({ m, j: join(m).length, c: churn(m).length }));
  const mx = Math.max(1, ...series.flatMap((s) => [s.j, s.c]));
  const jl = Array.from({ length: to - from + 1 }, (_, i) => from + i).flatMap(join), cl = Array.from({ length: to - from + 1 }, (_, i) => from + i).flatMap(churn);
  const byV = VERTICALS.map((v) => { const a = jl.filter((c) => c.verticals?.[v] === 'Active'); return { v, n: a.length, inr: a.reduce((s, c) => s + mrr(c), 0) }; });
  const vt = byV.reduce((s, x) => s + x.n, 0) || 1;
  const countries = [...new Set([...jl, ...cl].map((c) => c.country ?? 'Not set'))].sort();
  const sel = (name: string, val: string | number, opts: [string | number, string][]) => <select name={name} defaultValue={String(val)} className="ix-pill" style={{ background: '#fff' }}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  const months: [number, string][] = MN.map((n, i) => [i + 1, n]);
  const total = all.filter((c) => c.status !== 'Inactive').length, inactive = all.length - total;
  return (
    <InsightsShell title="Joining and churn" sub="Who joined, who left, and how MRR moved.">
      <form method="get" className="ix-acts" style={{ justifyContent: 'flex-end', marginTop: -50, marginBottom: 20 }}>
        {sel('y', year, [[2025, '2025'], [2026, '2026'], [2027, '2027']])}{sel('from', from, months.map(([v, l]) => [v, `From: ${l}`] as [number, string]))}{sel('to', to, months.map(([v, l]) => [v, `To: ${l}`] as [number, string]))}
        {sel('v', vf, [['', 'All verticals'], ...VERTICALS.map((v) => [v, v] as [string, string])])}<button className="btn" style={{ padding: '7px 16px' }}>Apply</button></form>
      <Tiles items={[['Joining', String(jn), `${rs(jm)}${jn ? ` · avg ${rs(jm / jn)}` : ''}`, 'g', 'plus'], ['Churn', String(ch), rs(cm), 'r'], ['Net students', `${jn - ch >= 0 ? '+' : ''}${jn - ch}`, `churn to joining ${jn ? (ch / jn).toFixed(2) : '0'}`, 'b', 'trend'], ['Net MRR movement', `${jm - cm >= 0 ? '+' : '−'}${rs(Math.abs(jm - cm))}`, `${MN[from - 1]}${from !== to ? ' to ' + MN[to - 1] : ''}`, 'p', 'dollar']]} />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: 14 }}>
        <div className="uk-card"><h2>Month by month</h2><p>Joining against churn, from the start and inactive dates in your sheet. Illustrative where start dates are placeholders.</p>
          <div className="uk-bars">{series.map((s) => <div key={s.m}><div className="cols"><i style={{ height: `${(s.j / mx) * 100}%`, background: 'linear-gradient(#4A86F0,#2A5BD6)' }} /><i style={{ height: `${(s.c / mx) * 100}%`, background: '#F59E0B' }} /></div><b>{MN[s.m - 1].slice(0, 3)}</b><div className="muted">{s.j} / {s.c}</div></div>)}</div>
          <div style={{ display: 'flex', gap: 16, fontSize: 13 }}><span><i className="ix-dot" style={{ background: '#2A5BD6' }} />Joining</span><span><i className="ix-dot" style={{ background: '#F59E0B' }} />Churn</span></div></div>
        <div className="uk-card"><h2>Joining share by vertical</h2><p>{MN[to - 1]} · total students {all.length.toLocaleString('en-IN')} ({total} active + {inactive} inactive)</p>
          <div style={{ display: 'flex', height: 16, borderRadius: 99, overflow: 'hidden', marginBottom: 14 }}>{byV.map((x) => <div key={x.v} style={{ width: `${(x.n / vt) * 100}%`, background: VCOLOR[x.v] }} />)}</div>
          <table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Vertical</th><th className="num">Joining</th><th className="num">MRR</th><th className="num">Share</th></tr></thead>
            <tbody>{byV.map((x) => <tr key={x.v}><td><i className="ix-dot" style={{ background: VCOLOR[x.v] }} />{x.v}</td><td className="num">{x.n}</td><td className="num">{Math.round(x.inr).toLocaleString('en-IN')}</td><td className="num">{Math.round((x.n / vt) * 100)}%</td></tr>)}</tbody></table></div>
      </div>
      <div className="uk-card"><h2>By country · {MN[to - 1]}{from !== to ? ` (from ${MN[from - 1]})` : ''}</h2>
        <table className="ix-t" style={{ width: '100%', marginTop: 8 }}><thead><tr><th>Country</th><th className="num">Joining</th><th className="num">Joining MRR</th><th className="num">Churn</th><th className="num">Net</th></tr></thead>
          <tbody>{countries.map((k) => { const j = jl.filter((c) => (c.country ?? 'Not set') === k), c = cl.filter((x) => (x.country ?? 'Not set') === k); const n = j.length - c.length; return <tr key={k}><td>{k}</td><td className="num">{j.length}</td><td className="num">{Math.round(j.reduce((s, x) => s + mrr(x), 0)).toLocaleString('en-IN')}</td><td className="num">{c.length}</td><td className="num" style={{ color: n < 0 ? '#D04545' : '#12875A', fontWeight: 700 }}>{n > 0 ? '+' : ''}{n}</td></tr>; })}
            {!countries.length && <tr><td colSpan={5} className="muted" style={{ padding: 16 }}>Nobody joined or left in this period.</td></tr>}</tbody></table></div>
    </InsightsShell>
  );
}
