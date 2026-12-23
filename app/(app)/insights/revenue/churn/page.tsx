import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import ChurnChart from '@/components/ins/ChurnChart';
import ChurnFilters from '@/components/ins/ChurnFilters';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, istToday, openMonth, verticalShares, VERTICALS, VCOLOR, type Customer } from '@/lib/insights';
import { emptyFig, getHistory, liveFigures, type MonthFig, type Split } from '@/lib/insHistory';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Joining and churn · Insights · Chapterone Academy' };

const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const L = (n: number) => '₹' + (n / 1e5).toFixed(1) + 'L';
const sg = (n: number) => (n >= 0 ? '+' : '') + n;
const sgr = (n: number) => (n >= 0 ? '+' : '−') + rs(Math.abs(n));
const QM: Record<number, number[]> = { 1: [4, 5, 6], 2: [7, 8, 9], 3: [10, 11, 12], 4: [1, 2, 3] };
const ALL_M = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];

function Dp({ cur, prev, inv }: { cur: number; prev: number; inv?: boolean }) {
  if (!prev) return <>&nbsp;</>;
  const p = ((cur - prev) / Math.abs(prev)) * 100, good = inv ? p <= 0 : p >= 0;
  return <><span className={`cj-dl ${good ? 'cj-up' : 'cj-dn'}`}>{p >= 0 ? '▲' : '▼'} {Math.abs(p).toFixed(1)}%</span> <small>vs prior period</small></>;
}
const Kc = ({ l, v, href, children }: { l: string; v: string | number; href?: string; children?: React.ReactNode }) => <div className="cj-kc"><small>{l}</small><b>{href ? <Link href={href} className="cj-lk">{v}</Link> : v}</b><div>{children ?? <>&nbsp;</>}</div></div>;
function Seg({ a, b }: { a: number; b: number }) { const t = a + b; return <div className="cj-sg"><i style={{ flex: t ? a : 1, background: t ? '#2A5BD6' : '#E4E9F4' }} />{t > 0 && b > 0 && <i style={{ flex: b, background: '#F59E0B' }} />}</div>; }
function Ticks({ items }: { items: { x: string; n: number }[] }) {
  const T = 48, t = items.reduce((s, i) => s + i.n, 0); let cum = 0, idx = 0; const cols: string[] = [];
  for (let i = 0; i < T; i++) { const pos = ((i + 0.5) / T) * t; while (idx < items.length && cum + items[idx].n < pos) { cum += items[idx].n; idx++; } cols.push(t && items[idx] ? VCOLOR[items[idx].x] : '#E4E9F4'); }
  return <div className="cj-tk">{cols.map((c, i) => <i key={i} style={{ background: c }} />)}</div>;
}

export default async function ChurnPage({ searchParams }: { searchParams: Promise<{ fy?: string; q?: string; m?: string; v?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const today = istToday(), ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
  const fy = Number(sp.fy) || (tm >= 4 ? ty : ty - 1);
  const q = QM[Number(sp.q)] ? String(Number(sp.q)) : '';
  const pool = q ? QM[Number(q)] : ALL_M;
  // Opened fresh (no filter chosen yet) it shows the current month; choosing a filter keeps what was chosen, and "All months" stays all.
  const fresh = !sp.fy && !sp.q && !sp.m && !sp.v;
  const m = fresh ? String(tm) : pool.includes(Number(sp.m)) ? String(Number(sp.m)) : '';
  const v = (VERTICALS as readonly string[]).includes(sp.v ?? '') ? (sp.v as string) : '';
  const fm = (mo: number) => (mo >= 4 ? `${fy}-${String(mo).padStart(2, '0')}` : `${fy + 1}-${String(mo).padStart(2, '0')}`);
  const shift = (key: string, d: number) => { let y = +key.slice(0, 4), mo = +key.slice(5) - 1 + d; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return `${y}-${String(mo + 1).padStart(2, '0')}`; };

  const [rates, all, hist, open, regRows] = await Promise.all([
    getRates(), sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers`, getHistory(), openMonth(),
    sql<{ mk: string; n: number }[]>`SELECT to_char(month,'YYYY-MM') AS mk, (count(*) FILTER (WHERE snap->>'status' = 'New Admission'))::int AS n FROM ins_invoices WHERE snap IS NOT NULL GROUP BY month`,
  ]);
  const openKey = open.slice(0, 7), map = rates.map;
  const ms = (m ? [Number(m)] : pool).map(fm), pm = ms.map((_, i) => shift(ms[0], i - ms.length)), cms = pool.map(fm);

  // Every figure opens the Customers module with exactly those students: joined by start date, left by inactive date.
  const lastDay = (mk: string) => `${mk}-${String(new Date(Date.UTC(+mk.slice(0, 4), +mk.slice(5), 0)).getUTCDate()).padStart(2, '0')}`;
  const link = (kind: 'join' | 'left', from: string, to: string, n: number, extra: { country?: string; vertical?: string } = {}) => {
    const p = new URLSearchParams({ status: 'All', [kind === 'join' ? 'joinFrom' : 'leftFrom']: from, [kind === 'join' ? 'joinTo' : 'leftTo']: to, n: String(n) });
    const vv = extra.vertical ?? v; if (vv) p.set('vertical', vv);
    if (extra.country) p.set('country', extra.country === 'Not set' ? 'none' : extra.country);
    return `/insights/revenue/customers/all?${p}`;
  };
  const pFrom = `${ms[0]}-01`, pTo = lastDay(ms[ms.length - 1]);
  const Lk = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="cj-lk">{children}</Link>;

  const cache = new Map<string, MonthFig>();
  const fig = (mk: string): MonthFig => {
    const k = mk + '|' + v; const hit = cache.get(k); if (hit) return hit;
    let f: MonthFig; const h = hist.get(mk);
    if (h) {
      if (v) { const j = h.j_vertical[v] ?? [0, 0], c = h.c_vertical[v] ?? [0, 0]; f = { ...emptyFig(), joined: j[0], joined_inr: j[1], churned: c[0], churned_inr: c[1], j_vertical: { [v]: j }, c_vertical: { [v]: c }, active: null, saved: true }; }
      else f = h;
    } else if (mk <= openKey) f = liveFigures(all, map, mk, v);
    else f = emptyFig();
    cache.set(k, f); return f;
  };
  const sum = (keys: string[]) => keys.reduce((a, k) => { const f = fig(k); return { jn: a.jn + f.joined, jm: a.jm + f.joined_inr, cn: a.cn + f.churned, cm: a.cm + f.churned_inr }; }, { jn: 0, jm: 0, cn: 0, cm: 0 });
  const A = sum(ms), P = sum(pm), net = A.jn - A.cn;
  const merge = (pick: (f: MonthFig) => Split) => { const o: Split = {}; for (const k of ms) for (const [x, t] of Object.entries(pick(fig(k)))) { const a = o[x] ?? (o[x] = [0, 0]); a[0] += t[0]; a[1] += t[1]; } return o; };
  const jC = merge((f) => f.j_country), cC = merge((f) => f.c_country), jV = merge((f) => f.j_vertical), cV = merge((f) => f.c_vertical);
  const cRows = [...new Set([...Object.keys(jC), ...Object.keys(cC)])].sort().map((x) => ({ x, j: jC[x]?.[0] ?? 0, ji: jC[x]?.[1] ?? 0, c: cC[x]?.[0] ?? 0, ci: cC[x]?.[1] ?? 0 }));
  const vRows = VERTICALS.map((x) => ({ x: x as string, j: jV[x]?.[0] ?? 0, ji: jV[x]?.[1] ?? 0, c: cV[x]?.[0] ?? 0, ci: cV[x]?.[1] ?? 0 }));
  const vJoinTotal = vRows.reduce((s, r) => s + r.j, 0);

  const liveActive = all.filter((c) => c.status === 'Active' || c.status === 'New Admission').length;
  const act = (mk: string): number | null => v ? null : hist.get(mk)?.active ?? (mk === openKey ? liveActive : null);
  const reg = new Map(regRows.map((r) => [r.mk, r.n])); reg.set(openKey, all.filter((c) => c.status === 'New Admission').length);
  let lastAct: number | null = null; for (const k of ms) { const a = act(k); if (a != null) lastAct = a; }
  const rows = ms.map((mk) => ({ mk, f: fig(mk) }));
  const mlabel = (mk: string) => `${MN[+mk.slice(5) - 1]} ${mk.slice(0, 4)}`;
  // The "Joining vs Register" column shows only when some month on screen disagrees with its register.
  const mismatch = () => rows.some(({ mk, f }) => { const g = reg.get(mk); return !v && g != null && g !== f.joined; });
  const showChk = mismatch();
  const chk = (mk: string, j: number) => { if (v) return <>—</>; const g = reg.get(mk); if (g == null) return <>—</>; return g === j ? <span className="cj-dl cj-up">✓ matches</span> : <span className="cj-dl cj-dn">Register joining {g}</span>; };

  const chartRows = cms.map((mk) => ({ m: mk, ji: fig(mk).joined_inr, ci: fig(mk).churned_inr }));
  let si = m ? cms.indexOf(fm(Number(m))) : -1; if (si < 0) { si = chartRows.length - 1; for (let i = chartRows.length - 1; i >= 0; i--) if (chartRows[i].ji || chartRows[i].ci) { si = i; break; } }

  const curMrr = all.filter((c) => (c.status === 'Active' || c.status === 'New Admission') && (!v || c.verticals?.[v] === 'Active')).reduce((s, c) => s + (v ? (verticalShares(c)[v] ?? 0) * (map[c.currency] ?? 0) : inrOf(invoiceOf(c), c.currency, map)), 0);
  const tot = A.jm + A.cm, fj = tot ? Math.round((A.jm / tot) * 56) : 0;
  const ticks = Array.from({ length: 56 }, (_, i) => { const a = ((-135 + (270 * i) / 55) * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), col = !tot ? '#E4E9F4' : i < fj ? '#2A5BD6' : '#F59E0B'; return <line key={i} x1={110 + 80 * s} y1={110 - 80 * c} x2={110 + 102 * s} y2={110 - 102 * c} stroke={col} strokeWidth="3.2" strokeLinecap="round" />; });
  const best = (f: (r: { j: number; c: number }) => number) => { const r = [...rows].filter((x) => f({ j: x.f.joined, c: x.f.churned }) > 0).sort((a, b) => f({ j: b.f.joined, c: b.f.churned }) - f({ j: a.f.joined, c: a.f.churned }))[0]; return r ? `${MN[+r.mk.slice(5) - 1].slice(0, 3)} ${r.mk.slice(2, 4)} · ${f({ j: r.f.joined, c: r.f.churned })}` : '—'; };
  const period = m ? mlabel(fm(Number(m))) : q ? `Q${q} · FY ${fy}-${String(fy + 1).slice(2)}` : `FY ${fy}-${String(fy + 1).slice(2)}`;
  const insight = !A.cn ? <>No MRR was lost to churn in this period. Current MRR is <b>{L(curMrr)}</b>.</> : <>Current MRR is <b>{L(curMrr)}</b>. If the <b>{L(A.cm)}</b> lost to churn in this period had stayed, MRR would be <b>{L(curMrr + A.cm)}</b>.</>;
  const vNote = v && ms.some((k) => hist.has(k));

  const Tbl = ({ data, first, tj, dots }: { data: { x: string; j: number; ji: number; c: number; ci: number }[]; first: string; tj: number; dots?: boolean }) => { const ex = (x: string) => (dots ? { vertical: x } : { country: x }); return (
    <table className="ix-t"><thead><tr><th>{first}</th><th className="num">Joining</th><th className="num">Joining revenue</th><th className="num">Joining share</th><th className="num">Churn</th><th className="num">Churn revenue</th><th className="num">Net students</th><th className="num">Net MRR</th></tr></thead>
      <tbody>{data.map((r) => <tr key={r.x}><td>{dots && <i className="ix-dot" style={{ background: VCOLOR[r.x] }} />}{r.x}</td><td className="num">{r.j ? <Lk href={link('join', pFrom, pTo, r.j, ex(r.x))}>{r.j}</Lk> : r.j}</td><td className="num">{num(r.ji)}</td><td className="num">{tj ? Math.round((r.j / tj) * 100) : 0}%</td><td className="num">{r.c ? <Lk href={link('left', pFrom, pTo, r.c, ex(r.x))}>{r.c}</Lk> : r.c}</td><td className="num">{num(r.ci)}</td><td className="num">{sg(r.j - r.c)}</td><td className="num">{num(r.ji - r.ci)}</td></tr>)}
        {!data.length && <tr><td colSpan={8} className="muted" style={{ padding: 16 }}>Nobody joined or left in this period.</td></tr>}
        <tr className="cj-tot"><td>Total</td><td className="num">{A.jn}</td><td className="num">{num(A.jm)}</td><td className="num">{A.jn ? '100%' : '0%'}</td><td className="num">{A.cn}</td><td className="num">{num(A.cm)}</td><td className="num">{sg(A.jn - A.cn)}</td><td className="num">{num(A.jm - A.cm)}</td></tr></tbody></table>
  ); };
  const fys: [number, string][] = [2022, 2023, 2024, 2025, 2026, 2027].map((y) => [y, `FY ${y}-${String(y + 1).slice(2)}`]);
  const qs: [string, string][] = [['', 'All quarters'], ['1', 'Q1 · Apr–Jun'], ['2', 'Q2 · Jul–Sep'], ['3', 'Q3 · Oct–Dec'], ['4', 'Q4 · Jan–Mar']];
  const mlist: [string, string][] = [['', 'All months'], ...pool.map((x) => [String(x), MN[x - 1]] as [string, string])];
  const vlist: [string, string][] = [['', 'All verticals'], ...VERTICALS.map((x) => [x, x] as [string, string])];

  return (
    <InsightsShell title="Joining and churn" sub="Who joined, who left, and how MRR moved." actions={<ChurnFilters fy={fy} q={q} m={m} v={v} fys={fys} qs={qs} ms={mlist} vs={vlist} />}>
      <div className="cj-pn">
        <div className="cj-pl">
          <div className="cj-ks"><Kc l="Joining count" v={A.jn} href={link('join', pFrom, pTo, A.jn)}><Dp cur={A.jn} prev={P.jn} /></Kc><Kc l="Churn count" v={A.cn} href={link('left', pFrom, pTo, A.cn)}><Dp cur={A.cn} prev={P.cn} inv /></Kc><Kc l="Net student movement" v={sg(net)}><Dp cur={net} prev={P.jn - P.cn} /></Kc></div>
          <div className="cj-ks"><Kc l="Joining revenue" v={rs(A.jm)} href={link('join', pFrom, pTo, A.jn)}><Dp cur={A.jm} prev={P.jm} /></Kc><Kc l="Churn revenue" v={rs(A.cm)} href={link('left', pFrom, pTo, A.cn)}><Dp cur={A.cm} prev={P.cm} inv /></Kc><Kc l="Average revenue per joining" v={A.jn ? rs(A.jm / A.jn) : '—'}><Dp cur={A.jn ? A.jm / A.jn : 0} prev={P.jn ? P.jm / P.jn : 0} /></Kc></div>
          <div className="cj-hh"><div><b className="cj-big">{sgr(A.jm - A.cm)}</b><small>Net MRR movement</small></div><div><Dp cur={A.jm - A.cm} prev={P.jm - P.cm} /></div></div>
          <ChurnChart rows={chartRows} sel={si} />
          <div className="cj-lg" style={{ margin: '6px 0 0 46px' }}><span><i className="ix-dot" style={{ background: '#2A5BD6' }} />Joining revenue</span><span><i className="ix-dot" style={{ background: '#F59E0B' }} />Churn revenue</span></div>
          <div className="cj-bt">
            <div className="cj-ins"><small>Insight</small><p>{insight}</p></div>
            <div className="cj-rt"><div className="cj-rh"><small>Ratios</small></div>
              <div className="cj-rr"><div><small>MRR lost to gain ratio</small><b>{A.jm ? (A.cm / A.jm).toFixed(2) : '—'}</b></div><Seg a={A.jm} b={A.cm} /><div className="cj-lg"><span>Joining revenue {rs(A.jm)}</span><span>Churn revenue {rs(A.cm)}</span></div></div>
              <div className="cj-rr"><div><small>Churn to joining ratio</small><b>{A.jn ? (A.cn / A.jn).toFixed(2) : '—'}</b></div><Seg a={A.jn} b={A.cn} /><div className="cj-lg"><span>{A.jn} joined</span><span>{A.cn} left</span></div></div>
            </div>
          </div>
        </div>
        <div className="cj-pr">
          <div className="cj-rg"><div className="cj-ringw"><svg viewBox="0 0 220 220">{ticks}</svg><div className="cj-rc"><small>Joining revenue</small><b>{rs(A.jm)}</b><em>Churn {rs(A.cm)}</em></div></div>
            <div className="cj-lg cj-c"><span><i className="ix-dot" style={{ background: '#2A5BD6' }} />Joining</span><span><i className="ix-dot" style={{ background: '#F59E0B' }} />Churn</span></div></div>
          <div className="cj-rs"><small>Joining by vertical</small><b className="cj-mid"><Lk href={link('join', pFrom, pTo, A.jn)}>{A.jn}</Lk></b><Ticks items={vRows.map((r) => ({ x: r.x, n: r.j }))} /><div className="cj-lg">{VERTICALS.map((x) => <span key={x}><i className="ix-dot" style={{ background: VCOLOR[x] }} />{x}</span>)}</div></div>
          <div className="cj-rs"><small>Churn by vertical</small><b className="cj-mid"><Lk href={link('left', pFrom, pTo, A.cn)}>{A.cn}</Lk></b><Ticks items={vRows.map((r) => ({ x: r.x, n: r.c }))} /><div className="cj-lg">{VERTICALS.map((x) => <span key={x}><i className="ix-dot" style={{ background: VCOLOR[x] }} />{x}</span>)}</div></div>
          <div className="cj-rs">
            <div className="cj-dr"><span>Period</span><b>{period}</b></div>
            <div className="cj-dr"><span>Most joinings</span><b>{best((r) => r.j)}</b></div>
            <div className="cj-dr"><span>Most churn</span><b>{best((r) => r.c)}</b></div>
            <div className="cj-dr"><span>Net students</span><b><span className={`cj-pl2 ${net >= 0 ? 'cj-up' : 'cj-dn'}`}>{net >= 0 ? 'Growing' : 'Shrinking'} {sg(net)}</span></b></div>
          </div>
        </div>
      </div>
      <div className="uk-card" id="cj-months"><h2>Month-wise trend</h2>
        <table className="ix-t cj-mt"><thead><tr><th>Month</th><th className="num">Joining</th><th className="num">Joining revenue</th><th className="num">Churn</th><th className="num">Churn revenue</th><th className="num">Net students</th><th className="num">Net MRR</th>
          <th className="num" title="Students on the register at the end of the month: Aug–Nov from each month's register, December live, April–July worked back from August">Active students at month end ⓘ</th>{showChk && <th className="num">Joining vs Register</th>}</tr></thead>
          <tbody>{rows.map(({ mk, f }) => <tr key={mk}><td>{mlabel(mk)}</td><td className="num">{f.joined ? <Lk href={link('join', `${mk}-01`, lastDay(mk), f.joined)}>{f.joined}</Lk> : f.joined}</td><td className="num">{num(f.joined_inr)}</td><td className="num">{f.churned ? <Lk href={link('left', `${mk}-01`, lastDay(mk), f.churned)}>{f.churned}</Lk> : f.churned}</td><td className="num">{num(f.churned_inr)}</td><td className="num">{sg(f.joined - f.churned)}</td><td className="num">{num(f.joined_inr - f.churned_inr)}</td><td className="num"><b>{act(mk) ?? '—'}</b></td>{showChk && <td className="num">{chk(mk, f.joined)}</td>}</tr>)}
            <tr className="cj-tot"><td>Total</td><td className="num">{A.jn}</td><td className="num">{num(A.jm)}</td><td className="num">{A.cn}</td><td className="num">{num(A.cm)}</td><td className="num">{sg(net)}</td><td className="num">{num(A.jm - A.cm)}</td><td className="num">{lastAct ?? '—'}</td>{showChk && <td />}</tr></tbody></table>
        {vNote && <p className="cj-note">With a vertical selected, country figures for months before December are not available.</p>}
      </div>
      <div className="uk-card cj-wide"><h2>Country-wise performance</h2><Tbl data={cRows} first="Country" tj={A.jn} /></div>
      <div className="uk-card cj-wide"><h2>Vertical-wise performance</h2><Tbl data={vRows} first="Vertical" tj={vJoinTotal} dots /></div>
    </InsightsShell>
  );
}
