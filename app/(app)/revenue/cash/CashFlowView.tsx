'use client';
import Link from 'next/link';
import { useState } from 'react';
import RevTabs from '@/components/RevTabs';
import type { CfMonth } from '@/lib/cashflow';

const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ml = (m: string) => `${MS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const N = (v: number | null | undefined) => (v == null ? '—' : `₹${Math.round(v).toLocaleString('en-IN')}`);
const L = (v: number) => `${(v / 1e5).toFixed(1)}L`;
const sum = <T,>(xs: T[], f: (x: T) => number | null) => xs.reduce((a, x) => a + (f(x) ?? 0), 0);
const any = <T,>(xs: T[], f: (x: T) => number | null) => xs.some((x) => f(x) != null);
const pct = (a: number | null, b: number | null) => (a != null && b ? `${((a / b) * 100).toFixed(1)}%` : '—');
const P = <span className="muted">pending</span>;
type Acct = 'llp' | 'sole' | 'both';

function Chart({ s }: { s: CfMonth[] }) {
  const W = 620, H = 250, p = 48, rev = (x: CfMonth) => x.rz + x.fee;
  const mx = Math.max(...s.flatMap((x) => [x.invL ?? 0, rev(x)]), 1) * 1.15, st = (W - p) / Math.max(s.length, 1), bw = Math.min(22, st / 2.6), h = (v: number) => ((H - 50) * v) / mx;
  return (
    <>
      <div className="cf-lg"><span><b style={{ color: '#13296F' }}>■</b> Invoices raised</span><span><b style={{ color: '#00A3E0' }}>■</b> Cash received in bank (Razorpay + direct fee receipts)</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        {[0, 1, 2, 3, 4].map((t) => { const y = H - 30 - ((H - 50) * t) / 4; return <g key={t}><line x1={p} x2={W} y1={y} y2={y} stroke="#E7EAF1" /><text x={p - 6} y={y + 4} fontSize="10" fill="#7A8196" textAnchor="end">{Math.round((mx * t) / 4 / 1e5)}L</text></g>; })}
        {s.map((x, i) => { const cx = p + st * i + st / 2, inv = x.invL ?? 0, cash = rev(x); return (
          <g key={x.m}>
            {inv > 0 && <><rect x={cx - bw - 1} y={H - 30 - h(inv)} width={bw} height={h(inv)} rx="4" fill="#13296F"><title>{`${ml(x.m)}: invoices ${N(inv)}`}</title></rect><text x={cx - bw / 2 - 1} y={H - 34 - h(inv)} fontSize="9" fill="#13296F" textAnchor="middle">{L(inv)}</text></>}
            <rect x={cx + 1} y={H - 30 - h(cash)} width={bw} height={h(cash)} rx="4" fill="#00A3E0"><title>{`${ml(x.m)}: cash received ${N(cash)}`}</title></rect>
            <text x={cx + bw / 2 + 1} y={H - 34 - h(cash)} fontSize="9" fill="#0B6C94" textAnchor="middle">{L(cash)}</text>
            <text x={cx} y={H - 12} fontSize="10" fill="#4d5b78" textAnchor="middle">{MS[+x.m.slice(5) - 1]}</text>
          </g>); })}
      </svg>
      <div className="cf-note">Invoices appear once the Zoho file is uploaded for the month. Cash received is the money that reached the bank for fees.</div>
    </>
  );
}

export default function CashFlowView({ months, cur }: { months: CfMonth[]; cur: string }) {
  const [A, setA] = useState<Acct>('llp'), [q, setQ] = useState(0), [m, setM] = useState('');
  const s = months.filter((x, i) => (m ? x.m === m : q ? Math.floor(i / 3) + 1 === q : true));
  const hero = (kp: React.ReactNode, cols = 5) => (
    <div className="cf-hero">
      <div className="cf-hr">
        <div><h1>Cash flow</h1>
          <div className="cf-seg">{([['llp', 'LLP account'], ['sole', 'Sole proprietary account'], ['both', 'Both']] as const).map(([k, l]) => <button key={k} type="button" className={A === k ? 'on' : ''} onClick={() => setA(k)}>{l}</button>)}</div></div>
        <div className="cf-fl">
          <label className="cf-sel"><span>Year</span><select><option>FY 2026-27</option></select></label>
          <label className="cf-sel"><span>Quarter</span><select value={q} onChange={(e) => { setQ(+e.target.value); setM(''); }}><option value="0">All</option><option value="1">Q1</option><option value="2">Q2</option><option value="3">Q3</option><option value="4">Q4</option></select></label>
          <label className="cf-sel"><span>Month</span><select value={m} onChange={(e) => { setM(e.target.value); setQ(0); }}><option value="">All</option>{months.map((x) => <option key={x.m} value={x.m}>{ml(x.m)}</option>)}</select></label>
        </div>
      </div>
      <div className="cf-kp" style={{ gridTemplateColumns: `repeat(${cols},minmax(0,1fr))` }}>{kp}</div>
    </div>
  );
  const K = (l: string, v: string) => <div className="cf-k"><span>{l}</span><b>{v}</b></div>;

  if (A === 'sole') {
    const hasI = any(s, (x) => x.invS), hasC = any(s, (x) => x.cashS), inv = sum(s, (x) => x.invS), cash = sum(s, (x) => x.cashS);
    return (<><RevTabs active="cash" />{hero(<>{K('Invoices raised', hasI ? N(inv) : 'Pending')}{K('Cash collected', hasC ? N(cash) : 'Pending')}{K('Collected %', hasI && hasC ? pct(cash, inv) : '—')}</>, 3)}
      <div className="card section"><div className="rv2-h"><h2>Month-wise, sole proprietary account</h2><span className="rv2-tag">From Zoho · no bank statement</span></div>
        <div className="table-wrap"><table><thead><tr><th>Month</th><th>Invoices raised</th><th>Cash collected</th><th>Collected %</th></tr></thead><tbody>{s.map((x) => <tr key={x.m}><td>{ml(x.m)}</td><td>{x.invS != null ? N(x.invS) : P}</td><td>{x.cashS != null ? N(x.cashS) : P}</td><td>{pct(x.cashS, x.invS)}</td></tr>)}</tbody></table></div></div></>);
  }
  if (A === 'both') {
    const il = sum(s, (x) => x.invL), is = sum(s, (x) => x.invS), cl = sum(s, (x) => x.cashL), cs = sum(s, (x) => x.cashS);
    return (<><RevTabs active="cash" />{hero(<>{K('Invoices raised, total', N(il + is))}{K('Cash collected, total', any(s, (x) => x.cashL ?? x.cashS) ? N(cl + cs) : 'Pending')}{K('Revenue in LLP bank', N(sum(s, (x) => x.rz + x.fee)))}</>, 3)}
      <div className="card section"><div className="rv2-h"><h2>Both accounts</h2></div><div className="table-wrap"><table><thead><tr><th>Month</th><th>Invoices, LLP</th><th>Invoices, Sole</th><th>Invoices, total</th><th>Cash, LLP</th><th>Cash, Sole</th><th>Cash, total</th><th>LLP revenue in bank</th></tr></thead><tbody>
        {s.map((x) => <tr key={x.m}><td>{ml(x.m)}</td><td>{x.invL != null ? N(x.invL) : P}</td><td>{x.invS != null ? N(x.invS) : P}</td><td>{x.invL != null || x.invS != null ? N((x.invL ?? 0) + (x.invS ?? 0)) : P}</td><td>{x.cashL != null ? N(x.cashL) : P}</td><td>{x.cashS != null ? N(x.cashS) : P}</td><td>{x.cashL != null || x.cashS != null ? N((x.cashL ?? 0) + (x.cashS ?? 0)) : P}</td><td>{N(x.rz + x.fee)}</td></tr>)}</tbody></table></div></div></>);
  }
  const rz = sum(s, (x) => x.rz), fee = sum(s, (x) => x.fee), non = sum(s, (x) => x.non), dep = sum(s, (x) => x.dep), inv = sum(s, (x) => x.invL), cash = sum(s, (x) => x.cashL);
  const pay = s.filter((x) => x.pay), pend = s.filter((x) => x.pend > 0.5), hasI = any(s, (x) => x.invL), hasC = any(s, (x) => x.cashL);
  const pg = sum(pay, (x) => x.pay!.gross), pn = sum(pay, (x) => x.pay!.n), pendT = sum(s, (x) => x.pend);
  return (
    <>
      <RevTabs active="cash" />
      {hero(<>{K('Invoices raised', hasI ? N(inv) : 'Pending')}{K('Cash collected', hasC ? N(cash) : 'Pending')}{K('Razorpay collected (gross)', pay.length ? N(pg) : 'Pending')}{K('Razorpay settled to bank', N(rz))}{K('Direct fee receipts', N(fee))}</>)}
      {pend.length > 0 && <div className="cf-alert"><div><b>Mapping pending in Banking:</b> {pend.map((x) => `${ml(x.m)} · ${N(x.pend)}`).join('  |  ')}</div><Link href="/bank">Open Banking</Link></div>}
      <div className="cf-g2">
        <div className="card"><div className="rv2-h"><h2>Collection journey</h2><span className="rv2-tag">LLP · Federal Bank</span></div>
          <div className="cf-step"><i>1</i><div><b>Invoicing</b><small>raised through the LLP account</small></div><em>{hasI ? N(inv) : 'Pending'}</em></div>
          <div className="cf-step"><i className="a">2</i><div><b>Razorpay</b><small>{pay.length ? `${pn} payments` : 'report pending'}</small></div><em>{pay.length ? N(pg) : 'Pending'}</em></div>
          <div className="cf-step"><i className="b">3</i><div><b>Direct receipts</b><small>{pendT > 0.5 ? `${N(pendT)} to classify` : 'fee receipts classified'}</small></div><em>{N(fee)}</em></div>
          <div className="cf-step"><i className="c">4</i><div><b>Total vs bank deposits</b><small>{pendT > 0.5 ? 'not fully mapped' : 'mapped, nil difference'}</small></div><em>{N(dep)}</em></div></div>
        <div className="card"><div className="rv2-h"><h2>Invoiced vs cash received</h2><span className="rv2-tag">LLP</span></div><Chart s={s} /></div>
      </div>
      <div className="card section"><div className="rv2-h"><h2>Month-wise cash flow, LLP</h2></div>
        <div className="table-wrap"><table className="cf-t"><thead>
          <tr><th /><th className="cf-g g1" colSpan={3}>1 · INVOICING</th><th className="cf-g g2" colSpan={6}>2 · RAZORPAY</th><th className="cf-g g3" colSpan={2}>3 · DIRECT</th><th className="cf-g g4" colSpan={4}>4 · TOTAL AND BANK MAPPING</th></tr>
          <tr><th>Month</th><th>Invoices raised</th><th>Cash collected</th><th>Collected %</th><th>Payments No.</th><th>Gross collected</th><th>Avg payment</th><th>Refunds</th><th>Settlements No.</th><th>Settled to bank</th><th>Direct fee receipts</th><th>To classify</th><th>Revenue in bank</th><th>Non-revenue</th><th>Total deposits in bank</th><th>Mapping</th></tr></thead><tbody>
          {s.map((x) => <tr key={x.m}><td>{ml(x.m)}{x.m === cur ? <span className="muted"> (so far)</span> : ''}</td><td>{x.invL != null ? N(x.invL) : P}</td><td>{x.cashL != null ? N(x.cashL) : P}</td><td>{pct(x.cashL, x.invL)}</td>
            <td>{x.pay ? x.pay.n : P}</td><td>{x.pay ? N(x.pay.gross) : P}</td><td>{x.pay ? N(x.pay.gross / x.pay.n) : P}</td><td>{x.pay ? N(x.pay.ref) : P}</td><td>{x.rzN}</td><td>{N(x.rz)}</td>
            <td>{N(x.fee)}</td><td>{x.pend > 0.5 ? <span className="rzc w">{N(x.pend)}</span> : '—'}</td><td>{N(x.rz + x.fee)}</td><td>{N(x.non)}</td><td>{N(x.dep)}</td>
            <td>{x.dep === 0 ? <span className="muted">no statement</span> : x.pend > 0.5 ? <span className="rzc w">pending in Banking</span> : <span className="rzc ok">Mapped ✓</span>}</td></tr>)}
          <tr className="total"><td>Total</td><td>{hasI ? N(inv) : ''}</td><td>{hasC ? N(cash) : ''}</td><td /><td>{pay.length ? pn : ''}</td><td>{pay.length ? N(pg) : ''}</td><td /><td /><td>{sum(s, (x) => x.rzN)}</td><td>{N(rz)}</td><td>{N(fee)}</td><td>{pendT > 0.5 ? N(pendT) : '—'}</td><td>{N(rz + fee)}</td><td>{N(non)}</td><td>{N(dep)}</td><td /></tr>
        </tbody></table></div></div>
    </>
  );
}
