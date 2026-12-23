'use client';
import { useState } from 'react';

const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const sgr = (n: number) => (n >= 0 ? '+' : '−') + rs(Math.abs(n));
const fl = (v: number) => (v === 0 ? '0' : v >= 1e5 ? (v / 1e5).toFixed(v % 1e5 ? 1 : 0) + 'L' : v / 1e3 + 'k');
export type ChartRow = { m: string; ji: number; ci: number };

/** Joining and churn revenue by month. Hover a month to see its figures. */
export default function ChurnChart({ rows, sel }: { rows: ChartRow[]; sel: number }) {
  const [hov, setHov] = useState<number | null>(null);
  const i = hov ?? sel, n = rows.length;
  const W = 760, H = 250, pl = 46, pr = 18, pt = 14, pb = 30;
  const mxv = Math.max(1, ...rows.flatMap((r) => [r.ji, r.ci]));
  const raw = mxv / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p, step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p, top = step * 4;
  const X = (k: number) => pl + (n > 1 ? (k * (W - pl - pr)) / (n - 1) : (W - pl - pr) / 2), Y = (v: number) => pt + (H - pt - pb) * (1 - v / top);
  const path = (key: 'ji' | 'ci') => rows.map((r, k) => { const x = X(k), y = Y(r[key]); if (!k) return `M${x},${y}`; const px = X(k - 1), py = Y(rows[k - 1][key]), cx = (px + x) / 2; return `C${cx},${py} ${cx},${y} ${x},${y}`; }).join(' ');
  const mon = (m: string) => MN[+m.slice(5) - 1].slice(0, 3);
  const r = rows[i], xp = (X(i) / W) * 100;
  return (
    <div className="cj-chw" onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W; setHov(Math.max(0, Math.min(n - 1, Math.round((x - pl) / ((W - pl - pr) / Math.max(1, n - 1)))))); }} onMouseLeave={() => setHov(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', width: '100%', height: 'auto' }}>
        <defs><linearGradient id="cjg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A5BD6" stopOpacity=".18" /><stop offset="1" stopColor="#2A5BD6" stopOpacity="0" /></linearGradient></defs>
        {[0, 1, 2, 3, 4].map((t) => <g key={t}><line x1={pl} x2={W - pr} y1={Y(t * step)} y2={Y(t * step)} stroke="#E7EDF8" strokeDasharray={t ? '3 5' : undefined} /><text x={pl - 10} y={Y(t * step) + 4} textAnchor="end" fontSize="12" fill="#8A96B0">{fl(t * step)}</text></g>)}
        {n > 1 && <><path d={`${path('ji')} L${X(n - 1)},${Y(0)} L${X(0)},${Y(0)}Z`} fill="url(#cjg)" /><path d={path('ji')} fill="none" stroke="#2A5BD6" strokeWidth="2.2" /><path d={path('ci')} fill="none" stroke="#F59E0B" strokeWidth="2.2" /></>}
        {rows.map((q, k) => <text key={q.m} x={X(k)} y={H - 8} textAnchor="middle" fontSize="12" fill="#6B7A99">{mon(q.m)}</text>)}
      </svg>
      <div className="cj-chov">
        <div className="cj-chl" style={{ left: `${xp}%`, top: `${(pt / H) * 100}%`, bottom: `${(pb / H) * 100}%` }} />
        <i className="cj-chd" style={{ left: `${xp}%`, top: `${(Y(r.ji) / H) * 100}%`, background: '#2A5BD6' }} />
        <i className="cj-chd" style={{ left: `${xp}%`, top: `${(Y(r.ci) / H) * 100}%`, background: '#F59E0B' }} />
        <div className="cj-cht" style={{ left: `${xp}%`, transform: `translateX(${xp > 62 ? 'calc(-100% - 14px)' : '14px'})` }}>
          <b>{MN[+r.m.slice(5) - 1]} {r.m.slice(0, 4)}</b>
          <div><i className="ix-dot" style={{ background: '#2A5BD6' }} />Joining<span>{rs(r.ji)}</span></div>
          <div><i className="ix-dot" style={{ background: '#F59E0B' }} />Churn<span>{rs(r.ci)}</span></div>
          <div className="cj-nt">Net<span>{sgr(r.ji - r.ci)}</span></div>
        </div>
        <div className="cj-chp" style={{ left: `${xp}%` }}>{mon(r.m)} {r.m.slice(2, 4)}</div>
      </div>
    </div>
  );
}
