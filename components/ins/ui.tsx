import Link from 'next/link';
import type { ReactNode } from 'react';

const P: Record<string, ReactNode> = {
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M16 5.3a3 3 0 010 5.4M18 14c1.8.7 3 2.3 3 5" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  arrow: <path d="M7 17L17 7M9 7h8v8" />,
  dollar: <path d="M12 4v16M16 8c0-1.7-1.8-2.8-4-2.8S8 6.3 8 8s1.8 2.4 4 3 4 1.3 4 3-1.8 2.8-4 2.8-4-1.1-4-2.8" />,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  archive: <><rect x="4" y="5" width="16" height="4" rx="1" /><path d="M5.5 9v9a1 1 0 001 1h11a1 1 0 001-1V9M10 13h4" /></>,
  trend: <path d="M4 16l5-5 4 4 7-8M15 7h5v5" />,
  receipt: <><path d="M7 4h10v16l-2.5-1.6L12 20l-2.5-1.6L7 20z" /><path d="M10 9h4M10 13h4" /></>,
};
export function Ico({ n, size = 22 }: { n: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{P[n] ?? P.users}</svg>;
}

/** A white stat card: coloured icon chip, small label, big value, optional foot line. */
export function Stat({ icon, color = 'b', label, value, foot, href }: { icon: string; color?: string; label: string; value: string; foot?: string; href?: string }) {
  const inner = <><span className={`uk-chip uk-${color}`}><Ico n={icon} /></span><div><small>{label}</small><b>{value}</b>{foot && <em>{foot}</em>}</div></>;
  if (href) return <Link href={href} className="uk-stat uk-link">{inner}</Link>;
  return <div className="uk-stat"><span className={`uk-chip uk-${color}`}><Ico n={icon} /></span><div><small>{label}</small><b>{value}</b>{foot && <em>{foot}</em>}</div></div>;
}

export function Ring({ pct, label = 'raised' }: { pct: number; label?: string }) {
  const r = 44, c = 2 * Math.PI * r;
  return <div className="uk-ring"><svg viewBox="0 0 108 108"><circle cx="54" cy="54" r={r} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="9" /><circle cx="54" cy="54" r={r} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(Math.min(100, pct) / 100) * c} ${c}`} transform="rotate(-90 54 54)" /></svg><div><b>{Math.round(pct)}%</b><span>{label}</span></div></div>;
}

export type BannerSplit = { label: string; sent: number; total: number };
export function Banner({ title, sub, pct, split, children }: { title: string; sub: string; pct?: number; split?: BannerSplit[]; children?: ReactNode }) {
  return <div className="uk-banner"><div style={{ flex: 1, minWidth: 0 }}><h2>{title}</h2>{sub && <p>{sub}</p>}
    {split && <div className="uk-bsplit">{split.map((t) => { const q = t.total ? Math.round((t.sent / t.total) * 100) : 0; return <div key={t.label} className="uk-bs"><div className="uk-bs-h"><span>{t.label}</span><b>{q}%</b></div><div className="uk-bs-bar"><i style={{ width: `${q}%` }} /></div><small>{t.sent.toLocaleString('en-IN')} of {t.total.toLocaleString('en-IN')} invoices raised</small></div>; })}</div>}
    <div className="uk-bacts">{children}</div></div>{pct !== undefined && <Ring pct={pct} />}</div>;
}

export function Donut({ parts, center }: { parts: { v: number; color: string }[]; center: string }) {
  const tot = parts.reduce((s, p) => s + p.v, 0) || 1, r = 70, c = 2 * Math.PI * r; let off = 0;
  return <div className="uk-donut"><svg viewBox="0 0 180 180"><g transform="rotate(-90 90 90)">{parts.map((p, i) => { const len = (p.v / tot) * c; const el = <circle key={i} cx="90" cy="90" r={r} fill="none" stroke={p.color} strokeWidth="26" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} />; off += len; return el; })}</g></svg><b>{center}</b></div>;
}

export function Bar({ pct, color }: { pct: number; color: string }) { return <div className="uk-bar"><div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} /></div>; }

/** Column chart: one bar per item, height relative to the tallest. */
function Wrap({ href, children }: { href?: string; children: React.ReactNode }) {
  return href ? <Link href={href} className="uk-col" style={{ textDecoration: 'none', color: 'inherit' }}>{children}</Link> : <div className="uk-col">{children}</div>;
}
export function Cols({ items, color = '#2A5BD6', fmt }: { items: { label: string; value: number; sub?: string; href?: string }[]; color?: string; fmt: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return <div className="uk-cols">{items.map((i) => <Wrap key={i.label} href={i.href}><span className="uk-colv">{fmt(i.value)}</span><div className="uk-colbar"><div style={{ height: `${(i.value / max) * 100}%`, background: color }} /></div><b>{i.label}</b>{i.sub && <small>{i.sub}</small>}</Wrap>)}</div>;
}
