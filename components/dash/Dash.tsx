import Link from 'next/link';
import type { ReactNode } from 'react';

/** Small dashboard pieces. Every one is a link, so any number or bar on a dashboard opens the detail behind it. */
export const PALETTE = ['#1F2F6B', '#4F6BD6', '#8FA2DD', '#E8A33D', '#2FB67C', '#C9CFE3'];

export function Kpi({ href, label, value, sub, tone }: { href: string; label: string; value: ReactNode; sub?: ReactNode; tone?: 'blue' | 'warn' }) {
  return (
    <Link href={href} className={`dash-kpi${tone ? ' ' + tone : ''}`}>
      <span>{label}</span><b>{value}</b>{sub != null && <small>{sub}</small>}<i aria-hidden>↗</i>
    </Link>
  );
}

export function Card({ title, sub, href, children, className }: { title: string; sub?: ReactNode; href?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`dash-card${className ? ' ' + className : ''}`}>
      <header><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>{href && <Link href={href} className="dash-more">View all ↗</Link>}</header>
      {children}
    </section>
  );
}

export type BarRow = { label: string; value: number; href: string; sub?: string; text?: string };
/** Horizontal bars, one row per item; the whole row is a link. */
export function HBars({ rows, empty = 'Nothing to show yet.' }: { rows: BarRow[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="muted small">{empty}</p>;
  return (
    <div className="dash-hbars">
      {rows.map((r) => (
        <Link key={r.label} href={r.href} className="dash-hrow">
          <span className="dash-hl">{r.label}{r.sub && <small>{r.sub}</small>}</span>
          <span className="dash-ht"><span style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></span>
          <b>{r.text ?? r.value}</b>
        </Link>
      ))}
    </div>
  );
}

export type Slice = { label: string; value: number; href: string };
/** Donut with a legend; each arc and each legend row is a link. */
export function Donut({ slices, centre, centreSub }: { slices: Slice[]; centre: string; centreSub: string }) {
  const total = slices.reduce((t, s) => t + s.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <div className="dash-donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={slices.map((s) => `${s.label} ${s.value}`).join(', ')}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#EEF1F8" strokeWidth="18" />
        {total > 0 && slices.map((s, i) => {
          const len = (s.value / total) * C; const el = (
            <a key={s.label} href={s.href}><circle cx="70" cy="70" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="18" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" /></a>);
          off += len; return el;
        })}
        <text x="70" y="68" textAnchor="middle" fontSize="17" fontWeight="600" fill="#1B2559">{centre}</text>
        <text x="70" y="85" textAnchor="middle" fontSize="9.5" fill="#6B7280">{centreSub}</text>
      </svg>
      <ul>{slices.map((s, i) => <li key={s.label}><Link href={s.href}><i style={{ background: PALETTE[i % PALETTE.length] }} />{s.label}<b>{s.value.toLocaleString('en-IN')}</b></Link></li>)}</ul>
    </div>
  );
}

export type ColPoint = { key: string; label: string; a: number; b?: number; href: string; on?: boolean };
/** Two-series column chart (e.g. employer CTC and gross payroll by month). Each month's columns are one link. */
export function Columns({ pts, aName, bName }: { pts: ColPoint[]; aName: string; bName?: string }) {
  const max = Math.max(1, ...pts.map((p) => Math.max(p.a, p.b ?? 0)));
  const step = 64, h = (v: number) => (v / max) * 110;
  return (
    <div>
      <svg viewBox={`0 0 ${pts.length * step + 12} 150`} className="dash-cols" role="img" aria-label={`${aName}${bName ? ' and ' + bName : ''} by month`}>
        {pts.map((p, i) => { const x = 8 + i * step; return (
          <a key={p.key} href={p.href} aria-label={`${p.label}: ${aName} ${Math.round(p.a)}${p.b != null ? `, ${bName} ${Math.round(p.b)}` : ''}`}>
            <rect x={x - 4} y={0} width={step - 4} height={142} rx={8} fill={p.on ? '#EAF0FF' : 'transparent'} className="dash-colhit" />
            <rect x={x + 6} y={122 - h(p.a)} width={18} height={Math.max(1, h(p.a))} rx={4} fill="#1F2F6B" />
            {p.b != null && <rect x={x + 27} y={122 - h(p.b)} width={18} height={Math.max(1, h(p.b))} rx={4} fill="#8FA2DD" />}
            <text x={x + 25} y={138} textAnchor="middle" fontSize="10" fill="#6B7280">{p.label}</text>
          </a>); })}
      </svg>
      <div className="pc-legend"><span><i style={{ background: '#1F2F6B' }} />{aName}</span>{bName && <span><i style={{ background: '#8FA2DD' }} />{bName}</span>}</div>
    </div>
  );
}
