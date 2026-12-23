'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';

export type MRow = { ym: string; es: number; ns: number; em: number; nm: number; open: boolean };
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const QM: Record<string, number[]> = { '1': [4, 5, 6], '2': [7, 8, 9], '3': [10, 11, 12], '4': [1, 2, 3] };
const href = (r: MRow) => (r.open ? '/insights/revenue/invoicing' : `/insights/revenue/register/${r.ym}`);
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const L = (n: number) => '₹' + (n / 1e5).toFixed(1) + 'L';
/** Indian financial year (April to March), by its starting calendar year. */
const fyOf = (ym: string) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7); return m >= 4 ? y : y - 1; };
const fyLabel = (y: number) => `FY ${y}-${String((y + 1) % 100).padStart(2, '0')}`;

export default function MonthRevenue({ rows, openYm }: { rows: MRow[]; openYm: string }) {
  const [fy, setFy] = useState(fyOf(openYm));
  const [q, setQ] = useState('');
  const [mo, setMo] = useState('');
  const map = useMemo(() => new Map(rows.map((r) => [r.ym, r])), [rows]);
  const fys = useMemo(() => [...new Set([...rows.map((r) => fyOf(r.ym)), fyOf(openYm)])].sort((a, b) => b - a), [rows, openYm]);
  const fyMonths = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
  const inQ = q ? QM[q] : fyMonths;
  const monthOpts = fyMonths.filter((m) => inQ.includes(m));
  const shown = (mo ? [+mo] : monthOpts).map((m) => {
    const ym = `${m >= 4 ? fy : fy + 1}-${String(m).padStart(2, '0')}`;
    const prevYm = m === 1 ? `${fy}-12` : `${m >= 4 ? fy : fy + 1}-${String(m - 1).padStart(2, '0')}`;
    const r = map.get(ym), p = map.get(prevYm);
    const tm = r ? r.em + r.nm : 0, pt = p ? p.em + p.nm : 0;
    return { m, ym, r, tm, ch: r && p && pt ? ((tm - pt) / pt) * 100 : null };
  });
  const mx = Math.max(1, ...shown.map((s) => s.tm)) * 1.12;
  return (
    <div className="uk-card rv-month">
      <div className="ix-head"><h2>Revenue by month</h2>
        <div className="ix-acts">
          <select className="ins-in" value={fy} onChange={(e) => { setFy(+e.target.value); setMo(''); }}>{fys.map((y) => <option key={y} value={y}>{fyLabel(y)}</option>)}</select>
          <select className="ins-in" value={q} onChange={(e) => { setQ(e.target.value); setMo(''); }}><option value="">All quarters</option><option value="1">Q1 · Apr–Jun</option><option value="2">Q2 · Jul–Sep</option><option value="3">Q3 · Oct–Dec</option><option value="4">Q4 · Jan–Mar</option></select>
          <select className="ins-in" value={mo} onChange={(e) => setMo(e.target.value)}><option value="">All months</option>{monthOpts.map((m) => <option key={m} value={m}>{MN[m - 1]}</option>)}</select>
        </div></div>
      <div className="rv-leg"><span><i className="ix-dot" style={{ background: '#2A5BD6' }} />Current MRR (existing students)</span><span><i className="ix-dot" style={{ background: '#10B981' }} />New admission MRR</span></div>
      <div className="rv-chart"><div className="rv-yax">{[1, .75, .5, .25, 0].map((f) => <span key={f}>{L(mx * f)}</span>)}</div>
        <div className="rv-plot">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="rv-gl" style={{ bottom: `${i * 25}%` }} />)}
          {shown.map((s) => <Link key={s.ym} href={s.r ? href(s.r) : '#'} className="rv-bc" style={{ textDecoration: 'none' }}>{s.r && s.tm > 0 ? (
            <div className="rv-stack" style={{ height: `${(s.tm / mx) * 100}%`, opacity: s.r.open ? 0.85 : 1 }} title={`${MN[s.m - 1]}: current ${rs(s.r.em)} + new admissions ${rs(s.r.nm)} = ${rs(s.tm)}`}>
              <em>{L(s.tm)}</em><div style={{ height: `${(s.r.nm / s.tm) * 100}%`, background: '#10B981', borderRadius: '8px 8px 0 0', minHeight: 3 }} /><div style={{ height: `${(s.r.em / s.tm) * 100}%`, background: '#2A5BD6' }} />
            </div>) : null}<b>{MN[s.m - 1].slice(0, 3)}</b></Link>)}</div></div>
      <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Month</th><th className="num">Current students</th><th className="num">New admissions</th><th className="num">Total students</th><th className="num">Current MRR (INR)</th><th className="num">New admission MRR (INR)</th><th className="num">Total MRR (INR)</th><th className="num">Change</th></tr></thead>
        <tbody>{shown.map((s) => s.r ? (
          <tr key={s.ym}><td><Link href={href(s.r)} style={{ color: '#2A5BD6', fontWeight: 600 }}>{MN[s.m - 1]}</Link>{s.r.open && <span className="ix-st NewAdmission" style={{ marginLeft: 8 }}>open</span>}</td><td className="num">{s.r.es}</td><td className="num">{s.r.ns}</td><td className="num"><b>{s.r.es + s.r.ns}</b></td><td className="num">{rs(s.r.em)}</td><td className="num">{rs(s.r.nm)}</td><td className="num"><b>{rs(s.tm)}</b></td>
            <td className="num">{s.ch === null ? '—' : <span className={`rv-dp ${s.ch >= 0 ? 'up' : 'dn'}`}>{s.ch >= 0 ? '▲' : '▼'} {Math.abs(s.ch).toFixed(2)}%</span>}</td></tr>
        ) : <tr key={s.ym} className="rv-empty"><td>{MN[s.m - 1]}</td><td className="num">—</td><td className="num">—</td><td className="num">—</td><td className="num">—</td><td className="num">—</td><td className="num">—</td><td className="num">—</td></tr>)}</tbody></table></div>
    </div>
  );
}
