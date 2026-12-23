'use client';
import { useRouter } from 'next/navigation';

export type Opt = [string | number, string];
/** The four filters of the Joining and churn page. Choosing one reloads the page. */
export default function ChurnFilters({ fy, q, m, v, fys, qs, ms, vs, base }: { base?: string; fy: number; q: string; m: string; v: string; fys: Opt[]; qs: Opt[]; ms: Opt[]; vs: Opt[] }) {
  const r = useRouter();
  const go = (k: 'fy' | 'q' | 'm' | 'v', val: string) => {
    const n = { fy: String(fy), q, m, v, [k]: val } as Record<string, string>;
    if (k === 'q') n.m = '';
    const p = new URLSearchParams(); for (const [a, b] of Object.entries(n)) if (b) p.set(a, b);
    r.push(`${base ?? '/insights/revenue/churn'}?${p.toString()}`);
  };
  const sel = (k: 'fy' | 'q' | 'm' | 'v', val: string | number, o: Opt[]) => <select className="cj-fp" value={String(val)} onChange={(e) => go(k, e.target.value)}>{o.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>;
  return <div className="cj-fr">{sel('fy', fy, fys)}{sel('q', q, qs)}{sel('m', m, ms)}{sel('v', v, vs)}</div>;
}
