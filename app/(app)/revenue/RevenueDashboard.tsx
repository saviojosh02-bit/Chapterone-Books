'use client';
import { Fragment, useMemo, useState } from 'react';

import { useRouter } from 'next/navigation';

type Ent = { id: number; name: string; short_name: string };
type Bu = { id: number; name: string };
type Row = { m: string; e: number; b: number; inv: number | null; cash: number | null };
type Agg = { inv: number | null; cash: number | null };

const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const QN = ['Apr–Jun', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar'];
const NAVY = '#172F82', SKY = '#00C3FF';
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const W0 = (v: number | null | undefined) => (v == null ? '—' : inr0.format(v));
const pct = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(1)}%`);
const fyl = (f: number) => `FY ${f}-${String((f + 1) % 100).padStart(2, '0')}`;
const ml = (m: string) => `${MS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const mm = (m: string) => MS[+m.slice(5) - 1];
const months = (fy: number) => Array.from({ length: 12 }, (_, i) => { const mo = ((3 + i) % 12) + 1; return `${fy + (mo < 4 ? 1 : 0)}-${String(mo).padStart(2, '0')}`; });
const addM = (m: string, n: number) => { let y = +m.slice(0, 4), mo = +m.slice(5) - 1 + n; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return `${y}-${String(mo + 1).padStart(2, '0')}`; };
const short = (v: number) => { const a = Math.abs(v); return a >= 1e7 ? `₹${(v / 1e7).toFixed(1)}Cr` : a >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : a >= 1e3 ? `₹${(v / 1e3).toFixed(0)}k` : `₹${v}`; };
const nice = (x: number) => { const p = Math.pow(10, Math.floor(Math.log10(x))), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
const rate = (a: Agg) => (a.inv && a.cash != null ? a.cash / a.inv : null);
const Cell = ({ v }: { v: number | null }) => (v == null ? <span className="muted">Not entered</span> : <>{W0(v)}</>);

export default function RevenueDashboard({ fy, fyOptions, entities, bus, rows }: { fy: number; fyOptions: number[]; entities: Ent[]; bus: Bu[]; rows: Row[] }) {
  const router = useRouter();
  const [q, setQ] = useState(0);
  const [m, setM] = useState('');
  const [v, setV] = useState(0); // 0 = all verticals, otherwise business unit id

  const idx = useMemo(() => { const x = new Map<string, Row>(); for (const r of rows) x.set(`${r.m}|${r.e}|${r.b}`, r); return x; }, [rows]);
  const E = entities.map((e) => e.id);
  const B = v ? [v] : bus.map((b) => b.id);
  const agg = (ms: string[], es: number[] = E, bs: number[] = B): Agg => {
    let inv: number | null = null, cash: number | null = null;
    for (const mo of ms) for (const e of es) for (const b of bs) {
      const r = idx.get(`${mo}|${e}|${b}`); if (!r) continue;
      if (r.inv != null) inv = (inv ?? 0) + r.inv;
      if (r.cash != null) cash = (cash ?? 0) + r.cash;
    }
    return { inv, cash };
  };

  const all = months(fy);
  const pm = m ? [m] : q ? all.slice((q - 1) * 3, q * 3) : all;
  const plabel = m ? ml(m) : q ? `Q${q} ${fyl(fy)} (${QN[q - 1]})` : fyl(fy);
  const vname = v ? bus.find((b) => b.id === v)?.name : '';
  const t = agg(pm);
  const en = pm.filter((mo) => agg([mo]).inv != null);
  const te = agg(en);
  // growth: compare only months that have figures, against the same months one period earlier
  const prev = en.map((mo) => addM(mo, -pm.length));
  const pv = agg(prev);
  const pl = m ? ml(addM(m, -1)) : q ? 'same months of previous quarter' : `${en.length < 12 ? `same ${en.length} months of ` : ''}${fyl(fy - 1)}`;
  const mAll = all.map((mo) => agg([mo]));
  const entered = pm.map((mo) => ({ m: mo, a: agg([mo]) })).filter((x) => x.a.inv != null);
  const best = [...entered].sort((x, y) => (y.a.inv ?? 0) - (x.a.inv ?? 0))[0];
  const lowc = entered.filter((x) => x.a.inv).sort((x, y) => (rate(x.a) ?? 0) - (rate(y.a) ?? 0))[0];
  const Ea = E.map((e) => agg(pm, [e]));
  const Ba = new Map(B.map((b) => [b, agg(pm, E, [b])]));
  const topB = [...B].sort((x, y) => (Ba.get(y)!.inv ?? 0) - (Ba.get(x)!.inv ?? 0))[0];
  const tableMonths = q || m ? all.slice(((q || Math.floor(all.indexOf(m) / 3) + 1) - 1) * 3, (q || Math.floor(all.indexOf(m) / 3) + 1) * 3) : all;
  const tt = agg(tableMonths);

  function pickMonth(mo: string) { setM(mo); setQ(Math.floor(all.indexOf(mo) / 3) + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  const Growth = ({ a, b }: { a: number | null; b: number | null }) => {
    if (a == null || !b) return <b className="muted">—<small>no data for {pl}</small></b>;
    const g = a / b - 1;
    return <b className={g >= 0 ? 'pos' : 'neg'}>{g >= 0 ? '▲ ' : '▼ '}{pct(Math.abs(g))}<small>vs {W0(b)} in {pl}</small></b>;
  };
  const Split = ({ label, k, tot }: { label: string; k: 'inv' | 'cash'; tot: number | null }) => {
    const a = Ea[0]?.[k] ?? 0, b = Ea[1]?.[k] ?? 0, p = tot ? a / tot : 0;
    return (
      <div className="rv-sp">
        <div className="rv-sp-t"><span>{label}</span><b>{W0(tot)}</b></div>
        {tot ? <>
          <div className="rv-sb"><div style={{ width: `${p * 100}%`, background: NAVY }}>{pct(p)}</div><div className="e1" style={{ width: `${(1 - p) * 100}%` }}>{pct(1 - p)}</div></div>
          <div className="rv-sl"><span>{entities[0]?.short_name} {W0(a)}</span><span>{entities[1]?.short_name} {W0(b)}</span></div>
        </> : <div className="rv-sl"><span className="muted">Not entered</span></div>}
      </div>
    );
  };
  const mxB = Math.max(1, ...B.map((b) => Ba.get(b)!.inv ?? 0));

  return (
    <div className="rv">
      <div className="rv-bar">
        <div><h1>Revenue</h1><div className="muted small">Showing {plabel}{vname ? ` · ${vname}` : ' · all verticals'}</div></div>
        <div className="rv-filters">
          <Sel id="rv-fy" label="Year" on value={String(fy)} onChange={(x) => router.push(`/revenue?fy=${x}`)} opts={fyOptions.map((y) => [String(y), fyl(y)])} />
          <Sel id="rv-q" label="Quarter" on={!!q} value={String(q)} onChange={(x) => { setQ(+x); setM(''); }} opts={[['0', 'All'], ...[1, 2, 3, 4].map((n) => [String(n), `Q${n} · ${QN[n - 1]}`] as [string, string])]} />
          <Sel id="rv-m" label="Month" on={!!m} value={m} onChange={(x) => { setM(x); if (x && !q) setQ(Math.floor(all.indexOf(x) / 3) + 1); }} opts={[['', 'All'], ...(q ? all.slice((q - 1) * 3, q * 3) : all).map((mo) => [mo, ml(mo)] as [string, string])]} />
          <Sel id="rv-v" label="Vertical" on={!!v} value={String(v)} onChange={(x) => setV(+x)} opts={[['0', 'All'], ...bus.map((b) => [String(b.id), b.name] as [string, string])]} />
          {(q || m || v) ? <button type="button" className="rv-reset" onClick={() => { setQ(0); setM(''); setV(0); }}>Clear filters</button> : null}
        </div>
      </div>

      <div className="grid g4">
        <div className="stat"><div className="label">Billed · accrual</div><div className="value">{t.inv == null ? 'Not entered' : W0(t.inv)}</div><div className="sub">{pm.length} month{pm.length > 1 ? 's' : ''} · {en.length} entered</div></div>
        <div className="stat"><div className="label">Cash received</div><div className="value">{t.cash == null ? 'Not entered' : W0(t.cash)}</div><div className="sub">Money received in the period</div></div>
        <div className="stat"><div className="label">Average per month</div><div className="value">{en.length ? W0(Math.round((t.inv ?? 0) / en.length)) : '—'}</div><div className="sub">{en.length ? `Billed · cash ${W0(Math.round((t.cash ?? 0) / en.length))}` : 'No months entered'}</div></div>
        <div className="stat hero"><div className="label">Collection rate</div><div className="value">{pct(rate(t))}</div><div className="sub">Cash received ÷ billed</div></div>
      </div>

      <div className="rv-g2">
        <div className="card">
          <h2>Billed vs cash received</h2><div className="muted small">{fyl(fy)}{pm.length < 12 ? ` · ${plabel} highlighted` : ''}</div>
          <Chart cats={all.map(mm)} inv={mAll.map((a) => a.inv)} cash={mAll.map((a) => a.cash)} active={all.map((mo) => pm.includes(mo))} onPick={(i) => pickMonth(all[i])} />
        </div>
        <div className="card">
          <h2>Key metrics</h2><div className="muted small">{plabel}{vname ? ` · ${vname}` : ''}</div>
          <div className="rv-hl">
            <div><span>Billing growth</span><Growth a={te.inv} b={pv.inv} /></div>
            <div><span>Cash growth</span><Growth a={te.cash} b={pv.cash} /></div>
            {pm.length > 1 && <>
              <div><span>Best billing month</span>{best ? <b>{ml(best.m)}<small>{W0(best.a.inv)}</small></b> : <b>—</b>}</div>
              <div><span>Lowest collection month</span>{lowc ? <b>{ml(lowc.m)}<small>{pct(rate(lowc.a))} collected</small></b> : <b>—</b>}</div>
            </>}
            {!v && <div><span>Top business unit</span>{topB && Ba.get(topB)!.inv ? <b>{bus.find((b) => b.id === topB)!.name}<small>{W0(Ba.get(topB)!.inv)} · {pct((Ba.get(topB)!.inv ?? 0) / (t.inv || 1))}</small></b> : <b>—</b>}</div>}
          </div>
        </div>
      </div>

      <div className="card section">
        <div className="card-head" style={{ marginBottom: 0 }}><h2>Revenue mix</h2>
          <div className="rv-legend">{entities.map((e, i) => <span key={e.id}><i style={{ background: i ? SKY : NAVY }} />{e.name}</span>)}</div></div>
        <div className="rv-split"><Split label="Billed (accrual)" k="inv" tot={t.inv} /><Split label="Cash received" k="cash" tot={t.cash} /></div>
        <div className="rv-bur h"><span>Business unit</span><span>Billed by entity</span><span className="r">Billed</span><span className="r hide">Share</span><span className="r hide">Collected</span></div>
        {B.map((b) => {
          const a = Ba.get(b)!, l = agg(pm, [E[0]], [b]).inv ?? 0, p = E[1] ? agg(pm, [E[1]], [b]).inv ?? 0 : 0, cr = rate(a);
          return (
            <div className="rv-bur" key={b}>
              <span className="nm">{bus.find((x) => x.id === b)!.name}</span>
              <div className="rv-sb thin"><div style={{ width: `${(l / mxB) * 100}%`, background: NAVY }} title={`${entities[0]?.short_name} ${W0(l)}`} /><div className="e1" style={{ width: `${(p / mxB) * 100}%` }} title={`${entities[1]?.short_name} ${W0(p)}`} /></div>
              <span className="r"><Cell v={a.inv} /></span>
              <span className="r hide">{t.inv && a.inv != null ? pct(a.inv / t.inv) : '—'}</span>
              <span className="r hide">{cr == null ? '—' : <span className="pill sky">{pct(cr)}</span>}</span>
            </div>
          );
        })}
      </div>

      <div className="card section">
        <div className="card-head"><h2>Month-wise</h2><span className="muted small">Click a month to filter the dashboard</span></div>
        <div className="table-wrap"><table>
          <thead><tr><th>Month</th><th className="num">Billed</th><th className="num">Cash received</th><th className="num">Collection rate</th><th className="num">Not yet collected</th></tr></thead>
          <tbody>
            {tableMonths.map((mo) => { const a = agg([mo]); return (
              <tr key={mo} className={mo === m ? 'rv-cur' : ''}><td><a href="#" onClick={(e) => { e.preventDefault(); pickMonth(mo); }}>{ml(mo)}</a></td>
                <td className="num"><Cell v={a.inv} /></td><td className="num"><Cell v={a.cash} /></td><td className="num">{pct(rate(a))}</td>
                <td className="num">{a.inv != null && a.cash != null ? W0(a.inv - a.cash) : '—'}</td></tr>); })}
            <tr className="total"><td>{tableMonths.length === 12 ? fyl(fy) : `Q${all.indexOf(tableMonths[0]) / 3 + 1} total`}</td>
              <td className="num"><Cell v={tt.inv} /></td><td className="num"><Cell v={tt.cash} /></td><td className="num">{pct(rate(tt))}</td>
              <td className="num">{tt.inv != null && tt.cash != null ? W0(tt.inv - tt.cash) : '—'}</td></tr>
          </tbody>
        </table></div>
      </div>

      {!q && !m && (
        <div className="card section">
          <h2 style={{ marginBottom: 10 }}>Quarter-wise</h2>
          <div className="table-wrap"><table>
            <thead><tr><th>Quarter</th><th className="num">Billed</th><th className="num">Cash received</th><th className="num">Collection rate</th><th className="num">Not yet collected</th></tr></thead>
            <tbody>{[1, 2, 3, 4].map((n) => { const a = agg(all.slice((n - 1) * 3, n * 3)); return (
              <tr key={n}><td><a href="#" onClick={(e) => { e.preventDefault(); setQ(n); setM(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Q{n}</a> <span className="muted">{QN[n - 1]}</span></td>
                <td className="num"><Cell v={a.inv} /></td><td className="num"><Cell v={a.cash} /></td><td className="num">{pct(rate(a))}</td>
                <td className="num">{a.inv != null && a.cash != null ? W0(a.inv - a.cash) : '—'}</td></tr>); })}</tbody>
          </table></div>
        </div>
      )}

      <div className="card section">
        <h2 style={{ marginBottom: 10 }}>Business Unit</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Business unit</th>{entities.map((e) => <Fragment key={e.id}><th className="num">{e.short_name} · Billed</th><th className="num">{e.short_name} · Cash</th></Fragment>)}
            <th className="num">Total billed</th><th className="num">Billing %</th><th className="num">Total cash</th><th className="num">Collection %</th></tr></thead>
          <tbody>
            {B.map((b) => { const a = Ba.get(b)!; return (
              <tr key={b}><td style={{ fontWeight: 700 }}>{bus.find((x) => x.id === b)!.name}</td>
                {E.map((e) => { const x = agg(pm, [e], [b]); return <Fragment key={e}><td className="num"><Cell v={x.inv} /></td><td className="num"><Cell v={x.cash} /></td></Fragment>; })}
                <td className="num"><Cell v={a.inv} /></td><td className="num">{t.inv && a.inv != null ? pct(a.inv / t.inv) : '—'}</td>
                <td className="num"><Cell v={a.cash} /></td><td className="num">{pct(rate(a))}</td></tr>); })}
            <tr className="total"><td>Total</td>{Ea.map((a, i) => <Fragment key={i}><td className="num"><Cell v={a.inv} /></td><td className="num"><Cell v={a.cash} /></td></Fragment>)}
              <td className="num"><Cell v={t.inv} /></td><td className="num">{t.inv != null ? '100%' : '—'}</td><td className="num"><Cell v={t.cash} /></td><td className="num">{pct(rate(t))}</td></tr>
          </tbody>
        </table></div>
      </div>
    </div>
  );
}

function Sel({ id, label, value, onChange, opts, on }: { id: string; label: string; value: string; onChange: (v: string) => void; opts: [string, string][]; on?: boolean }) {
  return (
    <label className={`rv-sel ${on ? 'on' : ''}`} htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </label>
  );
}

function Chart({ cats, inv, cash, active, onPick }: { cats: string[]; inv: (number | null)[]; cash: (number | null)[]; active: boolean[]; onPick: (i: number) => void }) {
  const [hov, setHov] = useState<number | null>(null);
  const W = 760, H = 320, L = 58, R = 10, T = 12, Bm = 28;
  const mx = nice(Math.max(1, ...inv.map((x) => x ?? 0), ...cash.map((x) => x ?? 0)));
  const iw = W - L - R, ih = H - T - Bm, gw = iw / cats.length, bw = Math.min(28, (gw * 0.72) / 2);
  const y = (v: number) => T + ih - (v / mx) * ih;
  const some = active.some((a) => !a);
  const tip = hov == null ? null : { x: ((L + gw * hov + gw / 2) / W) * 100, top: (Math.min(y(inv[hov] ?? 0), y(cash[hov] ?? 0)) / H) * 100 };
  return (
    <div className="rv-chart" onMouseLeave={() => setHov(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Billed and cash received by month">
        {[0, 1, 2, 3, 4].map((k) => { const v = (mx * k) / 4; return <g key={k}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e8ecf6" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#5d6685">{short(v)}</text></g>; })}
        {cats.map((c, i) => {
          const cx = L + gw * i + gw / 2, op = active[i] ? 1 : 0.25;
          return (
            <g key={c} onClick={() => onPick(i)} onMouseEnter={() => setHov(i)} style={{ cursor: 'pointer' }}>
              <rect x={L + gw * i + 2} y={T} width={gw - 4} height={ih} rx={6} fill={hov === i ? '#E8EEFB' : active[i] && some ? '#eefaff' : 'transparent'} />
              <text x={cx} y={H - 9} textAnchor="middle" fontSize="11.5" fill={active[i] ? '#141B33' : '#a7aec6'} fontWeight={active[i] ? 700 : 400}>{c}</text>
              {inv[i] != null && <rect x={cx - bw} y={y(inv[i]!)} width={bw - 3} height={T + ih - y(inv[i]!)} rx={3} fill={NAVY} opacity={op} />}
              {cash[i] != null && <rect x={cx} y={y(cash[i]!)} width={bw - 3} height={T + ih - y(cash[i]!)} rx={3} fill={SKY} opacity={op} />}
            </g>
          );
        })}
      </svg>
      {tip && hov != null && (
        <div className={`rv-tip ${tip.x > 70 ? 'left' : ''}`} style={{ left: `${tip.x}%`, top: `${Math.max(tip.top - 4, 2)}%` }} role="status">
          <b>{cats[hov]}</b>
          {inv[hov] == null && cash[hov] == null ? <div className="muted">Not entered</div> : <>
            <div><i style={{ background: NAVY }} />Billed<span>{W0(inv[hov])}</span></div>
            <div><i style={{ background: SKY }} />Cash received<span>{W0(cash[hov])}</span></div>
            {inv[hov] ? <div className="rt">Collection rate<span>{pct(cash[hov] != null ? cash[hov]! / inv[hov]! : null)}</span></div> : null}
          </>}
        </div>
      )}
      <div className="rv-legend" style={{ marginLeft: 56 }}><span><i style={{ background: NAVY }} />Billed (accrual)</span><span><i style={{ background: SKY }} />Cash received</span></div>
    </div>
  );
}
