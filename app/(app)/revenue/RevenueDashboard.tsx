'use client';
import { Fragment, useMemo, useState } from 'react';

import { useRouter } from 'next/navigation';

const V_COLORS: Record<string, string> = {
  'Connectadot Learning': '#00A3E0',
  'Artico The School': '#8E4FB8',
  'Clef Music Learning': '#E5A23A',
  'Pitone': '#E05AA0',
  'Chapterone Academy': '#13296F',
};
const vColor = (name: string) => V_COLORS[name] ?? '#5B6478';
import Icon from '@/components/Icon';
import { IMPORT_EVENT, type Imp } from './RevenueImport';
import { acctName } from './labels';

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

export default function RevenueDashboard({ fy, fyOptions, entities, bus, rows, imports, isAdmin, flags }: { flags?: React.ReactNode; fy: number; fyOptions: number[]; entities: Ent[]; bus: Bu[]; rows: Row[]; imports: Imp[]; isAdmin: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState(0);
  const [mgmt, setMgmt] = useState(false); // Edit split / Replace files / Delete are shown only when expanded
  const [m, setM] = useState('');
  const [v, setV] = useState(0); // 0 = all verticals, otherwise business unit id
  const [ent, setEnt] = useState(0); // 0 = both entities
  const [tab, setTab] = useState<'month' | 'quarter' | 'fy' | 'bu'>('month');

  const idx = useMemo(() => { const x = new Map<string, Row>(); for (const r of rows) x.set(`${r.m}|${r.e}|${r.b}`, r); return x; }, [rows]);
  const EALL = entities.map((e) => e.id);
  const E = ent ? [ent] : EALL;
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
  const lowc = entered.filter((x) => x.a.inv && x.a.cash != null).sort((x, y) => (rate(x.a) ?? 0) - (rate(y.a) ?? 0))[0];
  const Ea = EALL.map((e) => agg(pm, [e]));
  const Ba = new Map(B.map((b) => [b, agg(pm, E, [b])]));
  const topB = [...B].sort((x, y) => (Ba.get(y)!.inv ?? 0) - (Ba.get(x)!.inv ?? 0))[0];
  const tableMonths = q || m ? all.slice(((q || Math.floor(all.indexOf(m) / 3) + 1) - 1) * 3, (q || Math.floor(all.indexOf(m) / 3) + 1) * 3) : all;
  const tt = agg(tableMonths);

  function pickMonth(mo: string) { setM(mo); setQ(Math.floor(all.indexOf(mo) / 3) + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  const mxB = Math.max(1, ...B.map((b) => Ba.get(b)!.inv ?? 0));

  const growth = (a: number | null, b: number | null) => (a == null || !b ? null : a / b - 1);
  const gB = growth(te.inv, pv.inv), gC = growth(te.cash, pv.cash);
  const GChip = ({ g, light }: { g: number | null; light?: boolean }) => g == null ? null :
    <span className={`rv2-g ${g >= 0 ? 'up' : 'down'} ${light ? 'light' : ''}`}>{g >= 0 ? '+' : '−'}{pct(Math.abs(g))} vs {pl}</span>;
  const cr = rate(t);
  const R = 70, C = 2 * Math.PI * R;
  const short2 = (y: number) => `FY ${String(y).slice(2)}-${String((y + 1) % 100).padStart(2, '0')}`;
  const pshort = m ? ml(m) : q ? `Q${q} ${short2(fy)}` : short2(fy);
  const EntSplit = ({ k, light }: { k: 'inv' | 'cash'; light?: boolean }) => (
    <div className={`rv2-split ${light ? 'light' : ''}`}>
      {entities.map((e, i) => <span key={e.id}><i style={{ background: i ? SKY : NAVY }} />{e.short_name} <b>{W0(Ea[i]?.[k])}</b></span>)}
    </div>
  );
  const openImport = (detail: { mode: 'new' } | { mode: 'replace' | 'split' | 'delete'; e: number; m: string } = { mode: 'new' }) => window.dispatchEvent(new CustomEvent(IMPORT_EVENT, { detail }));
  const tallied = (i: Imp) => Object.keys(i.split).length > 0 && Math.round(Object.values(i.split).reduce((a, x) => a + x, 0) * 100) === Math.round(i.total * 100);
  const liveImps = imports.filter((i) => !i.deleted);
  const groups = Array.from(new Set(liveImps.map((i) => `${i.m}|${i.e}`))).map((k) => { const [mo, e] = k.split('|'); return { m: mo, e: +e, a: liveImps.find((i) => i.m === mo && i.e === +e && i.basis === 'accrual'), c: liveImps.find((i) => i.m === mo && i.e === +e && i.basis === 'cash') }; });
  const pending = groups.filter((g) => [g.a, g.c].some((x) => x && !tallied(x)));
  const deleted = imports.filter((i) => i.deleted);
  const entOf = (id: number) => entities.find((e) => e.id === id)!;
  async function restore(id: number) {
    const r = await fetch(`/api/revenue/imports/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'restore' }) });
    if (!r.ok) alert((await r.json().catch(() => ({}))).error || 'Could not restore'); else router.refresh();
  }

  return (
    <div className="rv rv2">
      <div className="rv-bar">
        <h1>Revenue</h1>
        <div className="rv-filters">
          <Sel id="rv-fy" label="Year" on value={String(fy)} onChange={(x) => router.push(`/revenue?fy=${x}`)} opts={fyOptions.map((y) => [String(y), fyl(y)])} />
          <Sel id="rv-q" label="Quarter" on={!!q} value={String(q)} onChange={(x) => { setQ(+x); setM(''); }} opts={[['0', 'All'], ...[1, 2, 3, 4].map((n) => [String(n), `Q${n} · ${QN[n - 1]}`] as [string, string])]} />
          <Sel id="rv-m" label="Month" on={!!m} value={m} onChange={(x) => { setM(x); if (x && !q) setQ(Math.floor(all.indexOf(x) / 3) + 1); }} opts={[['', 'All'], ...(q ? all.slice((q - 1) * 3, q * 3) : all).map((mo) => [mo, ml(mo)] as [string, string])]} />
          <Sel id="rv-v" label="Vertical" on={!!v} value={String(v)} onChange={(x) => setV(+x)} opts={[['0', 'All'], ...bus.map((b) => [String(b.id), b.name] as [string, string])]} />
          {(q || m || v || ent) ? <button type="button" className="rv-reset" onClick={() => { setQ(0); setM(''); setV(0); setEnt(0); }}>Clear filters</button> : null}
        </div>
      </div>
      {flags}

      {t.inv == null && t.cash == null && (
        <div className="rv2-empty">No revenue entered for {pshort}{vname ? ` · ${vname}` : ''} yet.{isAdmin && <button type="button" onClick={() => openImport()}>＋ Import Invoice</button>}</div>
      )}
      <div className="rv2-top">
        <div className="card rv2-hero">
          <div className="rv2-row">
            <div className="rv2-seg" role="group" aria-label="Entity">
              <button type="button" className={ent === 0 ? 'on' : ''} onClick={() => setEnt(0)}>Both</button>
              {entities.map((e) => <button key={e.id} type="button" className={ent === e.id ? 'on' : ''} onClick={() => setEnt(e.id)}>{e.short_name}</button>)}
            </div>
            <div className="rv2-per"><span>Period</span><b>{plabel}{vname ? ` · ${vname}` : ''}</b></div>
          </div>
          <div className="rv2-k">Accrual</div>
          <div className="rv2-big">{W0(t.inv ?? 0)}</div>
          <GChip g={gB} />
          {!ent && <EntSplit k="inv" />}
          <div className="rv2-row end">
            <div className="rv2-acts">
              {isAdmin && <button type="button" className="btn" onClick={() => openImport()}>＋ Import Invoice</button>}
              <span className="rv2-out">Avg {W0(en.length ? Math.round((t.inv ?? 0) / en.length) : 0)} / month</span>
            </div>
            <a href="#rv-tables" className="rv2-arrow" aria-label="Go to tables" title="Go to tables">↗</a>
          </div>
        </div>
        <div className="card rv2-accent">
          <span className="rv2-chip">CASH RECEIVED <i>✦</i></span>
          <div>
            <div className="rv2-k">Money received in {pshort}</div>
            <div className="rv2-big sm">{W0(t.cash ?? 0)} <GChip g={gC} light /></div>
            {!ent && <EntSplit k="cash" light />}
          </div>
          <div className="rv2-tiles">
            <div><span>Collection rate</span><b>{pct(cr)}</b></div>
            <div><span>Avg cash / month</span><b>{W0(en.length ? Math.round((t.cash ?? 0) / en.length) : 0)}</b></div>
          </div>
        </div>
      </div>

      <div className="rv2-three">
        <div className="card">
          <div className="rv2-h"><span className="rv2-ic"><Icon name="bank" size={16} /></span><h2>Collection</h2><span className="rv2-tag">{pshort}</span></div>
          <div className="rv2-ring">
            <svg viewBox="0 0 180 180" aria-label={`Collection rate ${pct(cr)}`}>
              <circle cx="90" cy="90" r={R} fill="none" stroke="#E7EBF3" strokeWidth="14" />
              {cr != null && <circle cx="90" cy="90" r={R} fill="none" stroke={cr >= 0.9 ? '#2B5BD7' : cr >= 0.7 ? '#E5A23A' : '#C2413A'} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${Math.min(cr, 1) * C} ${C}`} transform="rotate(-90 90 90)" />}
            </svg>
            <div><b>{pct(cr)}</b><span>{W0(t.cash)} of {W0(t.inv)}</span></div>
          </div>
          {lowc && pm.length > 1 && <div className="rv2-note">✦ Lowest collection: {ml(lowc.m)} · <em>{pct(rate(lowc.a))}</em></div>}
          <div className="rv2-ents">
            {entities.map((e, i) => <div key={e.id}><i style={{ background: i ? SKY : NAVY }} /><span>{e.short_name}</span><b>{W0(Ea[i]?.inv)}</b><small>{t.inv && Ea[i]?.inv != null && !ent ? pct(Ea[i].inv! / (Ea.reduce((s2, x) => s2 + (x.inv ?? 0), 0) || 1)) : ''}</small></div>)}
          </div>
        </div>

        <div className="card">
          <div className="rv2-h"><span className="rv2-ic"><Icon name="revenue" size={16} /></span><h2>Verticals</h2>{!v && topB && Ba.get(topB)!.inv ? <span className="rv2-tag">Top · {bus.find((b) => b.id === topB)!.name}</span> : null}</div>
          <div className="rv2-big sm2">{W0(t.inv ?? 0)}</div>
          {best && pm.length > 1 ? <div className="muted small">Best month {ml(best.m)} · {W0(best.a.inv)}</div> : <div className="muted small">Billed in {pshort}</div>}
          <div className="rv2-bars">
            {B.map((b) => { const a = Ba.get(b)!, sh = t.inv && a.inv != null ? a.inv / t.inv : 0, top1 = b === topB && !v && !!a.inv; return (
              <div key={b}>
                <div className="t"><span><i className="rv2-vdot" style={{ background: vColor(bus.find((x) => x.id === b)!.name) }} />{bus.find((x) => x.id === b)!.name}</span><b>{W0(a.inv)}</b></div>
                <div className="tr"><div className={top1 ? 'top' : ''} style={{ width: `${Math.max((a.inv ?? 0) / mxB * 100, a.inv ? 3 : 0)}%`, background: vColor(bus.find((x) => x.id === b)!.name) }}>{top1 && <em>{pct(sh)}</em>}</div></div>
                {a.inv != null && <div className="s">{pct(sh)} of billing · {pct(rate(a))} collected</div>}
              </div>); })}
          </div>
        </div>

        <div className="card">
          <div className="rv2-h"><span className="rv2-ic"><Icon name="statement" size={16} /></span><h2>Key metrics</h2><span className="rv2-tag">{pshort}</span></div>
          <div className="rv2-km">
            <div><span>Billing growth</span>{gB == null ? <b className="muted">—</b> : <b className={gB >= 0 ? 'pos' : 'neg'}>{gB >= 0 ? '▲ ' : '▼ '}{pct(Math.abs(gB))}<small>vs {W0(pv.inv)} in {pl}</small></b>}</div>
            <div><span>Cash growth</span>{gC == null ? <b className="muted">—</b> : <b className={gC >= 0 ? 'pos' : 'neg'}>{gC >= 0 ? '▲ ' : '▼ '}{pct(Math.abs(gC))}<small>vs {W0(pv.cash)} in {pl}</small></b>}</div>
            <div><span>Best billing month</span>{best ? <b>{ml(best.m)}<small>{W0(best.a.inv)}</small></b> : <b>—</b>}</div>
            <div><span>Lowest collection month</span>{lowc ? <b>{ml(lowc.m)}<small>{pct(rate(lowc.a))} collected</small></b> : <b>—</b>}</div>
            <div><span>Top business unit</span>{topB && Ba.get(topB)!.inv ? <b>{bus.find((b) => b.id === topB)!.name}<small>{W0(Ba.get(topB)!.inv)} · {pct((Ba.get(topB)!.inv ?? 0) / (t.inv || 1))}</small></b> : <b>—</b>}</div>
          </div>
        </div>
      </div>

      <div className="card section">
        <div className="rv2-h"><span className="rv2-ic"><Icon name="report" size={16} /></span><h2>Billed vs cash received</h2><span className="rv2-tag">{fyl(fy)}</span></div>
        <Chart cats={all.map(mm)} inv={mAll.map((a) => a.inv)} cash={mAll.map((a) => a.cash)} active={all.map((mo) => pm.includes(mo))} onPick={(i) => pickMonth(all[i])} />
      </div>

      {isAdmin && pending.length > 0 && (
        <div className="card section">
          <div className="rv2-h"><span className="rv2-ic"><Icon name="plus" size={16} /></span><h2>Pending vertical split</h2><span className="rv2-tag">{pending.length} to finish</span></div>
          <div className="table-wrap rv2-table"><table>
            <thead><tr><th>Month</th><th>Account</th><th className="num">Accrual</th><th className="num">Cash</th><th>Status</th><th /></tr></thead>
            <tbody>{pending.map((g) => <tr key={`${g.m}${g.e}`}><td>{ml(g.m)}</td><td>{acctName(entOf(g.e))}</td>
              <td className="num">{g.a ? W0(g.a.total) : <span className="muted">not uploaded</span>}</td><td className="num">{g.c ? W0(g.c.total) : <span className="muted">not uploaded</span>}</td>
              <td><span className="ri-pill warn">Split pending</span></td>
              <td style={{ whiteSpace: 'nowrap' }}><button type="button" className="lk" onClick={() => openImport({ mode: 'split', e: g.e, m: g.m })}>Split by vertical</button> · <button type="button" className="lk" onClick={() => openImport({ mode: 'replace', e: g.e, m: g.m })}>Replace files</button> · <button type="button" className="lk bad" onClick={() => openImport({ mode: 'delete', e: g.e, m: g.m })}>Delete month</button></td></tr>)}</tbody>
          </table></div>
        </div>
      )}

      <div className="card section" id="rv-tables">
        <div className="rv2-h"><div className="rv2-seg">
          <button type="button" className={tab === 'month' ? 'on' : ''} onClick={() => setTab('month')}>Month-wise</button>
          <button type="button" className={tab === 'quarter' ? 'on' : ''} onClick={() => setTab('quarter')}>Quarter-wise</button>
          <button type="button" className={tab === 'fy' ? 'on' : ''} onClick={() => setTab('fy')}>FY-wise</button>
          <button type="button" className={tab === 'bu' ? 'on' : ''} onClick={() => setTab('bu')}>Business Unit</button>
        </div>{tab === 'month' && <span className="muted small" style={{ marginLeft: 'auto' }}>Click a month to filter the dashboard</span>}{isAdmin && tab === 'month' && <button type="button" className="rzmg" aria-expanded={mgmt} onClick={() => setMgmt(!mgmt)}>{mgmt ? '▾ Hide manage options' : '▸ Manage uploaded months'}</button>}</div>
        <div className="table-wrap rv2-table"><table>
          {tab === 'month' && <>
            <thead><tr><th>Month</th>{E.map((e) => <Fragment key={e}><th className="num">{acctName(entOf(e))}<br />Accrual</th><th className="num">{acctName(entOf(e))}<br />Cash</th></Fragment>)}<th className="num">Total accrual</th><th className="num">Total cash</th><th className="num">Collection rate</th>{isAdmin && mgmt && <th>Manage</th>}</tr></thead>
            <tbody>
              {tableMonths.map((mo) => { const a = agg([mo]); const mg = groups.filter((g) => g.m === mo && [g.a, g.c].some((x) => x && tallied(x))); return (
                <tr key={mo} className={mo === m ? 'rv-cur' : ''}><td><a href="#" onClick={(e) => { e.preventDefault(); pickMonth(mo); }}>{ml(mo)}</a></td>
                  {E.map((e) => { const x = agg([mo], [e]); return <Fragment key={e}><td className="num"><Cell v={x.inv} /></td><td className="num"><Cell v={x.cash} /></td></Fragment>; })}
                  <td className="num"><Cell v={a.inv} /></td><td className="num"><Cell v={a.cash} /></td><td className="num">{pct(rate(a))}</td>
                  {isAdmin && mgmt && <td>{mg.map((g) => <div key={g.e} style={{ whiteSpace: 'nowrap' }}>{acctName(entOf(g.e))} · <button type="button" className="lk" onClick={() => openImport({ mode: 'split', e: g.e, m: mo })}>Edit split</button> · <button type="button" className="lk" onClick={() => openImport({ mode: 'replace', e: g.e, m: mo })}>Replace files</button> · <button type="button" className="lk bad" onClick={() => openImport({ mode: 'delete', e: g.e, m: mo })}>Delete</button></div>)}</td>}</tr>); })}
              <tr className="total"><td>{tableMonths.length === 12 ? fyl(fy) : `Q${all.indexOf(tableMonths[0]) / 3 + 1} total`}</td>
                {E.map((e) => { const x = agg(tableMonths, [e]); return <Fragment key={e}><td className="num"><Cell v={x.inv} /></td><td className="num"><Cell v={x.cash} /></td></Fragment>; })}
                <td className="num"><Cell v={tt.inv} /></td><td className="num"><Cell v={tt.cash} /></td><td className="num">{pct(rate(tt))}</td>{isAdmin && mgmt && <td />}</tr>
            </tbody></>}
          {(tab === 'quarter' || tab === 'fy') && <>
            <thead><tr><th>{tab === 'quarter' ? 'Quarter' : 'FY'}</th>{E.map((e) => <Fragment key={e}><th className="num">{acctName(entOf(e))}<br />Accrual</th><th className="num">{acctName(entOf(e))}<br />Cash</th></Fragment>)}<th className="num">Total accrual</th><th className="num">Total cash</th><th className="num">Collection rate</th></tr></thead>
            <tbody>{(tab === 'quarter' ? [1, 2, 3, 4].map((n) => ({ k: n, ms: all.slice((n - 1) * 3, n * 3) })) : [{ k: 0, ms: all }]).map((r) => { const a = agg(r.ms); return (
              <tr key={r.k} className={tab === 'quarter' && q === r.k ? 'rv-cur' : ''}><td>{tab === 'quarter' ? <><a href="#" onClick={(e) => { e.preventDefault(); setQ(r.k); setM(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Q{r.k}</a> <span className="muted">{QN[r.k - 1]}</span></> : fyl(fy)}</td>
                {E.map((e) => { const x = agg(r.ms, [e]); return <Fragment key={e}><td className="num"><Cell v={x.inv} /></td><td className="num"><Cell v={x.cash} /></td></Fragment>; })}
                <td className="num"><Cell v={a.inv} /></td><td className="num"><Cell v={a.cash} /></td><td className="num">{pct(rate(a))}</td></tr>); })}
              {tab === 'quarter' && (() => { const a = agg(all); return <tr className="total"><td>{fyl(fy)}</td>{E.map((e) => { const x = agg(all, [e]); return <Fragment key={e}><td className="num"><Cell v={x.inv} /></td><td className="num"><Cell v={x.cash} /></td></Fragment>; })}<td className="num"><Cell v={a.inv} /></td><td className="num"><Cell v={a.cash} /></td><td className="num">{pct(rate(a))}</td></tr>; })()}
            </tbody></>}
          {tab === 'bu' && <>
            <thead><tr><th>Business unit</th>{entities.map((e) => <Fragment key={e.id}><th className="num">{acctName(e)} · Accrual</th><th className="num">{acctName(e)} · Cash</th></Fragment>)}
              <th className="num">Total billed</th><th className="num">Billing %</th><th className="num">Total cash</th><th className="num">Collection %</th></tr></thead>
            <tbody>
              {B.map((b) => { const a = Ba.get(b)!; return (
                <tr key={b}><td style={{ fontWeight: 600 }}>{bus.find((x) => x.id === b)!.name}</td>
                  {EALL.map((e) => { const x = agg(pm, [e], [b]); return <Fragment key={e}><td className="num"><Cell v={x.inv} /></td><td className="num"><Cell v={x.cash} /></td></Fragment>; })}
                  <td className="num"><Cell v={a.inv} /></td><td className="num">{t.inv && a.inv != null ? pct(a.inv / t.inv) : '—'}</td>
                  <td className="num"><Cell v={a.cash} /></td><td className="num">{pct(rate(a))}</td></tr>); })}
              <tr className="total"><td>Total</td>{EALL.map((e) => { const x = agg(pm, [e]); return <Fragment key={e}><td className="num"><Cell v={x.inv} /></td><td className="num"><Cell v={x.cash} /></td></Fragment>; })}
                <td className="num"><Cell v={t.inv} /></td><td className="num">{t.inv != null ? '100%' : '—'}</td><td className="num"><Cell v={t.cash} /></td><td className="num">{pct(rate(t))}</td></tr>
            </tbody></>}
        </table></div>
      </div>
      {isAdmin && deleted.length > 0 && (
        <div className="card section">
          <div className="rv2-h"><h2>Recently deleted</h2><span className="rv2-tag">kept for recovery</span></div>
          <div className="table-wrap rv2-table"><table><tbody>{deleted.map((d) => <tr key={d.id}><td>{ml(d.m)}</td><td>{acctName(entOf(d.e))}</td><td>{d.basis === 'accrual' ? 'Accrual' : 'Cash'}</td><td className="num">{W0(d.total)}</td><td className="num"><button type="button" className="lk" onClick={() => restore(d.id)}>Restore</button></td></tr>)}</tbody></table></div>
        </div>
      )}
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
  const W = 1200, H = 340, L = 58, R = 10, T = 12, Bm = 28;
  const mx = nice(Math.max(100000, ...inv.map((x) => x ?? 0), ...cash.map((x) => x ?? 0)));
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
