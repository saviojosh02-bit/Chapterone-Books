'use client';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RzFlags, RzMatchCard } from '@/components/RzMatch';
import type { RzMonth, RzStatus } from '@/lib/razorpay';

const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ml = (m: string) => `${MS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const mm = (m: string) => MS[+m.slice(5) - 1];
const N = (v: number) => Math.round(v).toLocaleString('en-IN');
const R = (v: number) => `₹${N(v)}`;
const pc = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(d)}%`);
const sh = (v: number) => (v >= 1e7 ? `₹${(v / 1e7).toFixed(1)}Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `₹${Math.round(v / 1e3)}k` : `₹${Math.round(v)}`);
const fyOf = (m: string) => (+m.slice(5) >= 4 ? +m.slice(0, 4) : +m.slice(0, 4) - 1);
const fyl = (f: number) => `FY ${f}-${String((f + 1) % 100).padStart(2, '0')}`;
const qOf = (m: string) => { const o = +m.slice(5); return o >= 4 && o <= 6 ? 1 : o >= 7 && o <= 9 ? 2 : o >= 10 ? 3 : 4; };
const fm = (y: number) => Array.from({ length: 12 }, (_, i) => { const mo = ((3 + i) % 12) + 1; return `${mo < 4 ? y + 1 : y}-${String(mo).padStart(2, '0')}`; });
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);

type View = 'month' | 'quarter' | 'fy';
type Row = RzMonth & { f: number; q: number; part: boolean; mom: number | null };
type TRow = { label: string; fy: string; n: number; gross: number; fee: number; gst: number; ref: number; sn: number; sett: number; part: boolean; g: number | null };

function groupRows(rows: Row[], view: View): TRow[] {
  if (view === 'month') return rows.map((r) => ({ label: ml(r.m), fy: fyl(r.f), n: r.n, gross: r.gross, fee: r.fee, gst: r.gst, ref: r.ref, sn: r.sn, sett: r.sett, part: r.part, g: r.mom }));
  const m = new Map<string, Row[]>();
  rows.forEach((r) => { const k = view === 'fy' ? String(r.f) : `${r.f}q${r.q}`; m.set(k, [...(m.get(k) ?? []), r]); });
  const out = [...m.values()].map((rs) => ({ label: view === 'fy' ? fyl(rs[0].f) : `Q${rs[0].q} ${fyl(rs[0].f)}`, fy: fyl(rs[0].f), n: sum(rs, (r) => r.n), gross: sum(rs, (r) => r.gross), fee: sum(rs, (r) => r.fee), gst: sum(rs, (r) => r.gst), ref: sum(rs, (r) => r.ref), sn: sum(rs, (r) => r.sn), sett: sum(rs, (r) => r.sett), part: rs.some((r) => r.part), g: null as number | null }));
  out.forEach((x, i) => { const p = out[i - 1]; x.g = p && !x.part && !p.part && p.gross ? x.gross / p.gross - 1 : null; });
  return out;
}

function Bars({ cats, a, b, na, nb }: { cats: string[]; a: number[]; b: (number | null)[]; na: string; nb: string }) {
  const W = 900, H = 300, pad = 56, mx = Math.max(...a, ...b.map((x) => x || 0), 1) * 1.1, st = (W - pad) / cats.length, bw = Math.min(24, st / 2.6);
  return (<><div className="rzlg"><span><i style={{ background: '#3395FF' }} />{na}</span><span><i style={{ background: '#072654' }} />{nb}</span></div>
    <svg viewBox={`0 0 ${W} ${H}`} width="100%">
      {[0, 1, 2, 3, 4].map((t) => { const y = H - 30 - ((H - 50) * t) / 4; return <g key={t}><line x1={pad} x2={W} y1={y} y2={y} stroke="#E7EAF1" /><text x={pad - 8} y={y + 4} fontSize="11" fill="#7A8196" textAnchor="end">{sh((mx * t) / 4)}</text></g>; })}
      {cats.map((c, i) => { const x0 = pad + st * i + st / 2 - bw; return <g key={i}>
        {[[a[i], '#3395FF', na], [b[i], '#072654', nb]].map(([v, col, n], j) => v == null ? null : <rect key={j} x={x0 + j * bw} y={H - 30 - ((H - 50) * (v as number)) / mx} width={bw - 3} height={((H - 50) * (v as number)) / mx} rx="5" fill={col as string}><title>{`${c}: ${n} ${R(v as number)}`}</title></rect>)}
        {(cats.length <= 14 || i % 2 === 0) && <text x={pad + st * i + st / 2} y={H - 8} fontSize="11" fill="#4d5b78" textAnchor="middle">{c}</text>}</g>; })}
    </svg></>);
}
function Combo({ cats, n, ap }: { cats: string[]; n: number[]; ap: number[] }) {
  const W = 900, H = 300, pad = 56, mxn = Math.max(...n, 1) * 1.1, mxa = Math.max(...ap, 1) * 1.15, st = (W - 2 * pad) / cats.length, bw = Math.min(26, st / 2);
  const pts = cats.map((_, i) => [pad + st * i + st / 2, H - 30 - ((H - 50) * ap[i]) / mxa]);
  return (<><div className="rzlg"><span><i style={{ background: '#BFDDFF' }} />Payments No.</span><span><i style={{ background: '#072654' }} />Average payment value</span></div>
    <svg viewBox={`0 0 ${W} ${H}`} width="100%">
      {[0, 1, 2, 3, 4].map((t) => { const y = H - 30 - ((H - 50) * t) / 4; return <g key={t}><line x1={pad} x2={W - pad} y1={y} y2={y} stroke="#E7EAF1" /><text x={pad - 8} y={y + 4} fontSize="11" fill="#7A8196" textAnchor="end">{Math.round((mxn * t) / 4)}</text><text x={W - pad + 8} y={y + 4} fontSize="11" fill="#7A8196">{sh((mxa * t) / 4)}</text></g>; })}
      {cats.map((c, i) => <g key={i}><rect x={pts[i][0] - bw / 2} y={H - 30 - ((H - 50) * n[i]) / mxn} width={bw} height={((H - 50) * n[i]) / mxn} rx="5" fill="#BFDDFF"><title>{`${c}: ${N(n[i])} payments`}</title></rect>
        {(cats.length <= 14 || i % 2 === 0) && <text x={pts[i][0]} y={H - 8} fontSize="11" fill="#4d5b78" textAnchor="middle">{c}</text>}</g>)}
      <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('')} fill="none" stroke="#072654" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="4" fill="#072654"><title>{`${cats[i]}: avg payment ${R(ap[i])}`}</title></circle>)}
    </svg></>);
}
const Sel = ({ v, set }: { v: View; set: (v: View) => void }) => (
  <select className="rv2-tag rzcs" value={v} onChange={(e) => set(e.target.value as View)}>
    <option value="month">Month-wise</option><option value="quarter">Quarter-wise</option><option value="fy">FY-wise</option></select>);
const Hd = ({ ic, t, children }: { ic: string; t: string; children?: React.ReactNode }) => <div className="rv2-h"><span className="rv2-ic">{ic}</span><h2>{t}</h2>{children}</div>;

export default function RazorpayDashboard({ rows, statuses, isAdmin, cur }: { rows: RzMonth[]; statuses: RzStatus[]; isAdmin: boolean; cur: string }) {
  const all = useMemo<Row[]>(() => rows.map((r, i) => {
    const part = r.m === '2025-03' || r.m === cur; const p = rows[i - 1];
    return { ...r, f: fyOf(r.m), q: qOf(r.m), part, mom: p && !part && !(p.m === '2025-03') && p.gross ? r.gross / p.gross - 1 : null };
  }), [rows, cur]);
  const fys = [...new Set(all.map((r) => r.f))];
  const [per, setPer] = useState(rows.some((r) => fyOf(r.m) === fyOf(cur)) ? String(fyOf(cur)) : 'all'), [mon, setMon] = useState('all'), [V, setV] = useState<View>('month'), [c1, setC1] = useState<View>('month'), [c2, setC2] = useState<View>('month');
  const [imp, setImp] = useState(false), [toast, setToast] = useState(''), [repl, setRepl] = useState(''), [del, setDel] = useState(''), [dbusy, setDbusy] = useState(false), [mg, setMg] = useState(false);
  const router = useRouter();
  async function delMonth(m: string) {
    setDbusy(true);
    try {
      const r = await fetch('/api/razorpay/month', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ month: m }) }); const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Something went wrong');
      setToast(`${ml(m)} deleted: ${j.payments} payments and ${j.settlements} settlements removed. Upload the report again when it is ready.`); setTimeout(() => setToast(''), 9000); setDel(''); router.refresh();
    } catch (e) { setToast((e as Error).message); setTimeout(() => setToast(''), 9000); } finally { setDbusy(false); }
  }
  const rowsP = per === 'all' ? all : all.filter((r) => String(r.f) === per);
  const rows0 = mon === 'all' || !rowsP.some((r) => r.m === mon) ? rowsP : rowsP.filter((r) => r.m === mon);
  const g = sum(rows0, (r) => r.gross), c = sum(rows0, (r) => r.fee), gs = sum(rows0, (r) => r.gst), n = sum(rows0, (r) => r.n), sn = sum(rows0, (r) => r.sn), st = sum(rows0, (r) => r.sett), rf = sum(rows0, (r) => r.ref);
  const full = rows0.filter((r) => !r.part);
  const best = [...rows0].sort((a, b) => b.gross - a.gross)[0], mostN = [...rows0].sort((a, b) => b.n - a.n)[0];
  const gr = [...full].filter((r) => r.mom != null).sort((a, b) => (b.mom ?? 0) - (a.mom ?? 0))[0];
  const lowc = [...full].filter((r) => r.gross).sort((a, b) => a.fee / a.gross - b.fee / b.gross)[0];
  const top5 = [...rows0].sort((a, b) => b.gross - a.gross).slice(0, 5);
  const last = [...full].filter((r) => r.mom != null).at(-1);
  const avgP = n ? g / n : 0;
  const mk = (view: View) => groupRows(rowsP, view);
  const tbl = groupRows(rowsP, V);
  const tT = { n: sum(rowsP, (r) => r.n), g: sum(rowsP, (r) => r.gross), c: sum(rowsP, (r) => r.fee), gs: sum(rowsP, (r) => r.gst), rf: sum(rowsP, (r) => r.ref), sn: sum(rowsP, (r) => r.sn), st: sum(rowsP, (r) => r.sett) };
  const series = (view: View) => { const t = mk(view); return view === 'month' ? { cat: rowsP.map((r) => `${mm(r.m)} '${r.m.slice(2, 4)}`), gr: rowsP.map((r) => r.gross), se: rowsP.map((r) => r.sett || null), n: rowsP.map((r) => r.n), ap: rowsP.map((r) => (r.n ? r.gross / r.n : 0)) } : { cat: t.map((x) => x.label.replace(' FY ', ' ')), gr: t.map((x) => x.gross), se: t.map((x) => x.sett || null), n: t.map((x) => x.n), ap: t.map((x) => (x.n ? x.gross / x.n : 0)) }; };
  const s1 = series(c1), s2 = series(c2);
  type Pt = { g: string; n: React.ReactNode; p: number };
  const pts: Pt[] = [];
  const sg = (v: number) => `${v >= 0 ? '+' : ''}${pc(v)}`, cl = (v: number, goodUp = true) => ((v >= 0) === goodUp ? 'g' : 'r');
  const ly = (m: string) => all.find((x) => x.m === `${+m.slice(0, 4) - 1}${m.slice(4)}` && !x.part);
  if (best && g) {
    const lf = full.at(-1), pm = lf ? ly(lf.m) : undefined;
    pts.push({ p: 5, g: 'Collections', n: <><b>{ml(best.m)}</b> is the best collection month at <b>{R(best.gross)}</b> across <b>{N(best.n)}</b> payments.</> });
    if (last) pts.push({ p: 4, g: 'Collections', n: <>Latest full month, <b>{ml(last.m)}</b>, is <b className={cl(last.mom ?? 0)}>{sg(last.mom ?? 0)}</b> on the month before.</> });
    if (lf && pm) pts.push({ p: 3, g: 'Collections', n: <><b>{ml(lf.m)}</b> against <b>{ml(pm.m)}</b>: gross <b>{R(lf.gross)}</b> vs <b>{R(pm.gross)}</b> (<b className={cl(lf.gross - pm.gross)}>{sg(lf.gross / pm.gross - 1)}</b>), payments <b>{N(lf.n)}</b> vs <b>{N(pm.n)}</b> (<b className={cl(lf.n - pm.n)}>{sg(pm.n ? lf.n / pm.n - 1 : 0)}</b>).</> });
    const cf = Math.max(...all.map((r) => r.f)), curM = all.filter((r) => r.f === cf && !r.part);
    const pairs = curM.map((r) => [r, ly(r.m)] as const).filter((p) => p[1]) as (readonly [Row, Row])[];
    if (pairs.length) {
      const cg = sum(pairs, (p) => p[0].gross), pg = sum(pairs, (p) => p[1].gross);
      pts.push({ p: 2, g: 'Collections', n: <><b>{fyl(cf)}</b> so far ({mm(pairs[0][0].m)} to {mm(pairs[pairs.length - 1][0].m)}) is <b className={cl(cg - pg)}>{sg(cg / pg - 1)}</b> on the same months of {fyl(cf - 1)}: {R(cg)} against {R(pg)}.</> });
    }
    pts.push({ p: 6, g: 'Charges', n: <>Gateway charges are <b>{pc(c / g, 2)}</b> of gross, <b>{R(c)}</b> in total, of which <b>{R(gs)}</b> is GST.</> });
    if (lf && pm && lf.gross && pm.gross) { const d = (lf.fee / lf.gross - pm.fee / pm.gross) * 100; pts.push({ p: 7, g: 'Charges', n: <><b>{ml(lf.m)}</b> charge rate is <b>{pc(lf.fee / lf.gross, 2)}</b> against <b>{pc(pm.fee / pm.gross, 2)}</b> in {ml(pm.m)}, <b className={cl(d, false)}>{d >= 0 ? '+' : ''}{d.toFixed(2)} points</b>.</> }); }
    const hi = [...full].filter((r) => r.gross).sort((a, b) => b.fee / b.gross - a.fee / a.gross)[0];
    if (hi) pts.push({ p: 9, g: 'Charges', n: <>Highest charge rate: <b>{ml(hi.m)}</b> at <b>{pc(hi.fee / hi.gross, 2)}</b> of gross.</> });
    pts.push({ p: 8, g: 'Refunds', n: <>Refunds so far <b>{R(rf)}</b>, <b>{pc(g ? rf / g : null, 2)}</b> of gross.</> });
    if (lf && pm) pts.push({ p: 10, g: 'Refunds', n: <><b>{ml(lf.m)}</b> refunds <b>{R(lf.ref)}</b> against <b>{R(pm.ref)}</b> in {ml(pm.m)}.</> });
  }
  const pend = statuses.filter((x) => x.st !== 'ok');
  pts.push({ p: 1, g: 'Data status', n: pend.length ? <><b className="r">{pend.length} month{pend.length > 1 ? 's' : ''} not fully updated</b>: {pend.map((x) => `${ml(x.m)} (${x.st === 'rz' ? 'Razorpay report' : x.st === 'bank' ? 'bank statement' : x.st === 'none' ? 'both files' : 'check settlements'})`).join(', ')}.</> : <>All months from April 2026 are uploaded and matched with the bank.</> });
  const booked = rows.filter((r) => r.m >= '2026-04' && r.fee > 0);
  pts.push({ p: 11, g: 'Data status', n: <>Booked in Expenses this FY: <b>{R(sum(booked, (r) => r.fee))}</b> of gateway charges over <b>{booked.length}</b> month{booked.length === 1 ? '' : 's'}.</> });
  const expRows = rows0.filter((r) => r.m >= '2026-04' && r.fee > 0);
  const hdr = (k: string) => (V === 'month' ? 'MoM' : V === 'quarter' ? 'QoQ' : 'YoY') + ' growth in gross';
  return (
    <>
      <div className="rzh">
        <div className="rzh-top">
          <div>{/* eslint-disable-next-line @next/next/no-img-element */}<img className="rzlogo" src="/razorpay-logo.png" alt="Razorpay" /><h1>Collections and settlements</h1></div>
          <div className="rzh-ctl">
            {isAdmin && <button type="button" className="rzimp" onClick={() => setImp(true)}>＋ Import Razorpay report</button>}
            <label className="rzsel"><span>Period</span><select value={per} onChange={(e) => { setPer(e.target.value); setMon('all'); }}><option value="all">All periods</option>{fys.map((f) => <option key={f} value={f}>{fyl(f)}</option>)}</select></label>
            <label className="rzsel"><span>Month</span><select value={mon} onChange={(e) => setMon(e.target.value)}><option value="all">All months</option>{rowsP.map((r) => <option key={r.m} value={r.m}>{ml(r.m)}</option>)}</select></label>
          </div>
        </div>
        <div className="rzk-row">
          {[['Razorpay payments No.', N(n), `Avg payment ${R(avgP)}`], ['Razorpay gross collected', R(g), `Avg ${R(g / (rows0.length || 1))} / month`], ['Gateway charges incl. GST', R(c), `${pc(g ? c / g : null, 2)} of gross`], ['Settlements No.', N(sn), `Avg ${R(st / (sn || 1))} each`], ['Razorpay settlements to bank', R(st), `${pc(g ? st / g : null)} of gross`]].map(([l, v, s]) => <div key={l} className="rzk"><span>{l}</span><b>{v}</b><small>{s}</small></div>)}
        </div>
      </div>
      <RzFlags st={statuses} where="razorpay" />
      <div className="rz2">
        <div className="card"><Hd ic="▥" t="Gross collected vs settled to bank"><Sel v={c1} set={setC1} /></Hd><Bars cats={s1.cat} a={s1.gr} b={s1.se} na="Gross collected" nb="Settled to bank" /></div>
        <div className="rzhi">
          {best && <div className="rzt"><span>Best collection month</span><b>{ml(best.m)}</b><small>{R(best.gross)}</small></div>}
          {mostN && <div className="rzt"><span>Most payments in a month</span><b>{ml(mostN.m)}</b><small>{N(mostN.n)} payments</small></div>}
          <div className="rzt"><span>Best month-on-month growth</span><b>{gr ? ml(gr.m) : '—'}</b><small className="g">{gr ? `+${pc(gr.mom)}` : ''}</small></div>
          <div className="rzt"><span>Lowest charge rate</span><b>{lowc ? ml(lowc.m) : '—'}</b><small>{lowc ? `${pc(lowc.fee / lowc.gross, 2)} of gross` : ''}</small></div>
        </div>
      </div>
      <div className="rz2 b">
        <div className="card"><Hd ic="↗" t="Payments and average payment value"><Sel v={c2} set={setC2} /></Hd><Combo cats={s2.cat} n={s2.n} ap={s2.ap} /></div>
        <div className="card"><Hd ic="★" t="Top 5 months"><span className="rv2-tag">by gross</span></Hd>
          <div className="rztop">{top5.map((r, i) => <div key={r.m}><i className={`rk${i < 3 ? ` r${i + 1}` : ''}`}>{i + 1}</i><span>{ml(r.m)}<small>{N(r.n)} payments</small></span><b>{R(r.gross)}</b><em style={{ width: `${(r.gross / top5[0].gross) * 100}%` }} /></div>)}</div></div>
      </div>
      <div className="rz2 c">
        <div className="card"><Hd ic="▤" t="KPI metrics"><span className="rv2-tag">{mon !== 'all' && rows0.length === 1 ? ml(rows0[0].m) : per === 'all' ? 'All periods' : fyl(+per)}</span></Hd><div className="rv2-km">
          <div><span>Average payment value</span><b>{R(avgP)}</b></div><div><span>Charges % of gross</span><b>{pc(g ? c / g : null, 2)}<small>GST on charges {R(gs)}</small></b></div>
          <div><span>Gross less gateway charges</span><b>{R(g - c)}</b></div><div><span>Settled to bank, % of net</span><b>{pc(g - c - rf > 0 ? st / (g - c - rf) : null)}</b></div><div><span>Refunds</span><b>{R(rf)}</b></div></div></div>
        <div className="card"><Hd ic="!" t="Important points" />{(() => { const top = [...pts].sort((a, b) => a.p - b.p).slice(0, 6); return ['Collections', 'Charges', 'Refunds', 'Data status'].filter((gname) => top.some((p) => p.g === gname)).map((gname) => <div key={gname}><div className="rzpg">{gname}</div><ul className="rzpts">{top.filter((p) => p.g === gname).map((p, i) => <li key={i}>{p.n}</li>)}</ul></div>); })()}</div>
      </div>
      <div className="rz2 c">
        <div className="card"><Hd ic="▤" t="Mapped to Expenses"></Hd>
          <div className="table-wrap"><table><thead><tr><th>Month</th><th>Gateway fee excl. GST</th><th>GST on charges</th><th>Total charges</th><th>Expenses</th></tr></thead><tbody>
            {expRows.length === 0 && <tr><td colSpan={5} className="muted" style={{ textAlign: 'left' }}>Charges from April 2026 appear here once the Razorpay report is uploaded</td></tr>}
            {expRows.map((r) => <tr key={r.m}><td>{ml(r.m)}</td><td>{N(r.fee - r.gst)}</td><td>{N(r.gst)}</td><td>{N(r.fee)}</td><td><span className="rzc ok">Booked</span></td></tr>)}
            {expRows.length > 0 && <tr className="total"><td>Total</td><td>{N(sum(expRows, (r) => r.fee - r.gst))}</td><td>{N(sum(expRows, (r) => r.gst))}</td><td>{N(sum(expRows, (r) => r.fee))}</td><td /></tr>}
          </tbody></table></div></div>
        <RzMatchCard st={statuses} months={rows0.length ? rows0.map((r) => r.m).concat(mon === 'all' && per === 'all' ? statuses.map((s) => s.m) : []) : []} />
      </div>
      <div className="card section" id="tbl">
        <div className="rv2-h"><h2>{V === 'month' ? 'Month-wise' : V === 'quarter' ? 'Quarter-wise' : 'FY-wise'} Razorpay dashboard</h2>
          <div className="rzseg l">{(['month', 'quarter', 'fy'] as View[]).map((k) => <button key={k} type="button" className={V === k ? 'on' : ''} onClick={() => setV(k)}>{k === 'month' ? 'Month-wise' : k === 'quarter' ? 'Quarter-wise' : 'FY-wise'}</button>)}</div></div>
        <div className="table-wrap"><table><thead><tr><th>{V === 'month' ? 'Month' : V === 'quarter' ? 'Quarter' : 'FY'}</th>{V === 'month' && <th>FY</th>}<th>Razorpay payments No.</th><th>Razorpay gross collected</th><th>Gateway charges incl. GST</th><th>Gateway fee excl. GST</th><th>GST on charges</th><th>Gross less gateway charges</th><th>Refunds</th><th>Charges % of gross</th><th>{hdr('')}</th><th>Settlements No.</th><th>Razorpay settlements to bank</th></tr></thead><tbody>
          {tbl.map((r) => <tr key={r.label}><td>{r.label}</td>{V === 'month' && <td>{r.fy}</td>}<td>{N(r.n)}</td><td>{N(r.gross)}</td><td>{N(r.fee)}</td><td>{N(r.fee - r.gst)}</td><td>{N(r.gst)}</td><td>{N(r.gross - r.fee)}</td><td>{N(r.ref)}</td><td>{pc(r.gross ? r.fee / r.gross : null, 2)}</td><td className={r.g == null ? '' : r.g < 0 ? 'r' : 'g'}>{r.g == null ? '—' : `${r.g > 0 ? '+' : ''}${pc(r.g)}`}</td><td>{r.sn || '—'}</td><td>{r.sett ? N(r.sett) : '—'}</td></tr>)}
          <tr className="total"><td>Total</td>{V === 'month' && <td />}<td>{N(tT.n)}</td><td>{N(tT.g)}</td><td>{N(tT.c)}</td><td>{N(tT.c - tT.gs)}</td><td>{N(tT.gs)}</td><td>{N(tT.g - tT.c)}</td><td>{N(tT.rf)}</td><td>{pc(tT.g ? tT.c / tT.g : null, 2)}</td><td /><td>{N(tT.sn)}</td><td>{N(tT.st)}</td></tr>
        </tbody></table></div></div>
      {isAdmin && (() => { const up = rows.filter((r) => r.m >= '2026-04' && (r.n || r.sn)); return (
        <div className="card section" id="uploaded">
          <div className="rv2-h"><h2>Uploaded months</h2><span className="rv2-tag">replace or delete a month</span><button type="button" className="rzmg" aria-expanded={mg} onClick={() => setMg(!mg)}>{mg ? '▾ Hide' : '▸ Show'}</button></div>
          {mg && <><div className="table-wrap"><table><thead><tr><th>Month</th><th>Razorpay payments No.</th><th>Gross collected</th><th>Settlements</th><th>Settled to bank</th><th /></tr></thead><tbody>
            {up.length === 0 && <tr><td colSpan={6} className="muted" style={{ textAlign: 'left' }}>Nothing uploaded yet for April 2026 onwards</td></tr>}
            {up.map((r) => <tr key={r.m}><td>{ml(r.m)}</td><td>{N(r.n)}</td><td>{N(r.gross)}</td><td>{N(r.sn)}</td><td>{N(r.sett)}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{del === r.m
                ? <>Delete {ml(r.m)}? <button type="button" className="lk bad" disabled={dbusy} onClick={() => delMonth(r.m)}>{dbusy ? 'Deleting…' : 'Yes, delete'}</button> · <button type="button" className="lk" onClick={() => setDel('')}>Cancel</button></>
                : <><button type="button" className="lk" onClick={() => setRepl(r.m)}>Replace report</button> · <button type="button" className="lk bad" onClick={() => setDel(r.m)}>Delete month</button></>}</td></tr>)}
          </tbody></table></div>
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 12.5 }}>Replace report removes that month&apos;s payments and settlements and loads the new file in their place. Delete month removes them, and the charges leave Expenses with them.</p></>}
        </div>); })()}
      {(imp || repl) && <ImportModal replace={repl} onClose={() => { setImp(false); setRepl(''); }} onDone={(t) => { setImp(false); setRepl(''); setToast(t); setTimeout(() => setToast(''), 9000); }} />}
      {toast && <div id="toast" className="on">{toast}</div>}
    </>
  );
}

type Rev = { file: { name: string; rows: number; payments: number; refunds: number; settlements: number; ignored: number }; months: { m: string; inScope: boolean; inHistory: boolean; payments: number; newPayments: number; gross: number; fee: number; gst: number; refunds: number; newSettlements: number; settled: number; inBank: number }[]; added: { payments: number; refunds: number; settlements: number }; skipped: { payments: number; settlements: number }; pending: { n: number; amount: number }; nothingNew?: boolean };

function ImportModal({ replace, onClose, onDone }: { replace?: string; onClose: () => void; onDone: (t: string) => void }) {
  const router = useRouter();
  const [fy, setFy] = useState(replace ? fyOf(replace) : 2026), [sc, setSc] = useState<'y' | 'q' | 'm'>(replace ? 'm' : 'q'), [q, setQ] = useState(1), [mo, setMo] = useState(replace || '2026-04');
  const [file, setFile] = useState<File | null>(null), [rev, setRev] = useState<Rev | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const ms = sc === 'y' ? fm(fy) : sc === 'q' ? fm(fy).slice((q - 1) * 3, q * 3) : [mo];
  const scope = `${fyl(fy)} · ${sc === 'y' ? 'Full year' : sc === 'q' ? `Q${q}` : ml(mo)}`;
  async function call(f: File, mode: 'review' | 'import') {
    const fd = new FormData(); fd.append('file', f); fd.append('mode', mode); fd.append('scope', scope); fd.append('months', JSON.stringify(ms)); if (replace) fd.append('replace', replace);
    const r = await fetch('/api/razorpay/import', { method: 'POST', body: fd }); const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Something went wrong'); return j as Rev & { importId?: number };
  }
  async function pick(f: File | null) {
    setFile(f); setRev(null); setErr(''); if (!f) return; setBusy(true);
    try { setRev(await call(f, 'review')); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function go() {
    if (!file) return; setBusy(true); setErr('');
    try {
      const j = await call(file, 'import'); router.refresh();
      onDone(replace ? `${ml(replace)} replaced from ${j.file.name}: ${j.added.payments} payments and ${j.added.settlements} settlements loaded.` : j.nothingNew ? 'Nothing new in this report: every payment and settlement was already there.' : `Imported ${j.file.name}: ${j.added.payments} payments and ${j.added.settlements} settlements added. Charges are in Expenses once, and settlements match the bank by UTR.`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  const T = (k: keyof Rev['months'][number]) => rev ? sum(rev.months, (x) => x[k] as number) : 0;
  return (
    <div className="ri-mo" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ri-md wide">
        <h2>{replace ? `Replace Razorpay report · ${ml(replace)}` : 'Import Razorpay report'}</h2>
        {replace && <p className="muted" style={{ margin: '0 0 6px' }}>Everything saved for {ml(replace)} is removed and the rows for {ml(replace)} in this file are loaded in their place.</p>}
        {!replace && <div className="rzsc">
          <label className="rv-sel on"><span>Year</span><select value={fy} onChange={(e) => { setFy(+e.target.value); setMo(fm(+e.target.value)[0]); setRev(null); setFile(null); }}>{[2025, 2026, 2027].map((y) => <option key={y} value={y}>{fyl(y)}</option>)}</select></label>
          <div className="rzseg l">{([['y', 'Full year'], ['q', 'Quarter'], ['m', 'Month']] as const).map(([k, t]) => <button key={k} type="button" className={sc === k ? 'on' : ''} onClick={() => { setSc(k); setRev(null); setFile(null); }}>{t}</button>)}</div>
          {sc === 'q' && <label className="rv-sel on"><span>Quarter</span><select value={q} onChange={(e) => { setQ(+e.target.value); setRev(null); setFile(null); }}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{`Q${n} · ${['Apr–Jun', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar'][n - 1]}`}</option>)}</select></label>}
          {sc === 'm' && <label className="rv-sel on"><span>Month</span><select value={mo} onChange={(e) => { setMo(e.target.value); setRev(null); setFile(null); }}>{fm(fy).map((x) => <option key={x} value={x}>{ml(x)}</option>)}</select></label>}
        </div>}
        <div className={`ri-dz ${rev ? 'ok' : ''}`} style={{ marginTop: 14 }}>
          <h3>Razorpay combined report</h3>
          <input ref={ref} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          <button type="button" className="btn ghost" disabled={busy} onClick={() => ref.current?.click()}>{file ? 'Choose a different file' : 'Choose file'}</button>
          {busy && !rev && <span className="muted" style={{ marginLeft: 12 }}>Reading the report…</span>}
        </div>
        {err && <div className="rzerr">{err}</div>}
        {rev && <div className="rzrev">
          <div className="ri-tl ok"><span>📄 {rev.file.name}</span><span>{N(rev.file.rows)} rows · {N(rev.file.payments)} payments · {rev.file.settlements} settlements{rev.file.refunds ? ` · ${rev.file.refunds} refunds` : ''}</span></div>
          <div className="table-wrap" style={{ marginTop: 12 }}><table><thead><tr><th>Month</th><th>Period</th><th>New payments</th><th>Gross collected</th><th>Charges incl. GST</th><th>GST on charges</th><th>New settlements</th><th>In the bank</th></tr></thead><tbody>
            {rev.months.map((x) => <tr key={x.m}><td>{ml(x.m)}</td><td><span className={`rzc ${x.inHistory ? '' : x.inScope ? 'ok' : 'w'}`}>{x.inHistory ? 'Already in history' : x.inScope ? 'In period' : 'Outside'}</span></td><td>{x.newPayments}{x.payments !== x.newPayments ? <span className="muted"> of {x.payments}</span> : ''}</td><td>{N(x.gross)}</td><td>{N(x.fee)}</td><td>{N(x.gst)}</td><td>{x.newSettlements ? `${x.newSettlements} · ${N(x.settled)}` : '—'}</td><td>{x.newSettlements ? `${x.inBank} of ${x.newSettlements}` : '—'}</td></tr>)}
            <tr className="total"><td>Total</td><td /><td>{N(T('newPayments'))}</td><td>{N(T('gross'))}</td><td>{N(T('fee'))}</td><td>{N(T('gst'))}</td><td>{N(T('newSettlements'))} · {N(T('settled'))}</td><td>{N(T('inBank'))}</td></tr></tbody></table></div>
          {(rev.skipped.payments > 0 || rev.pending.n > 0) && <div className="rzrule">{rev.skipped.payments > 0 && <>{rev.skipped.payments} payments were already in the system or in the history and are skipped. </>}{rev.pending.n > 0 && <>{rev.pending.n} settlements ({R(rev.pending.amount)}) are on payments but have no settlement row yet, so they stay pending until a later report.</>}</div>}
        </div>}
        <div className="ri-mf"><span /><span><button type="button" className="btn ghost" onClick={onClose}>Cancel</button> <button type="button" className="btn" disabled={!rev || busy} onClick={go}>{busy && rev ? (replace ? 'Replacing…' : 'Importing…') : replace ? 'Replace month' : 'Import'}</button></span></div>
      </div>
    </div>
  );
}
