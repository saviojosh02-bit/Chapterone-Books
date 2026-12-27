import type { Alloc, Calc, RowData } from '@/lib/paycalc';
export type AggRow = { month: string; sid: string; grp: string; status: string; data: RowData };
export type Tot = { heads: number; hours: number; batch: number; demo: number; half: number; ctc: number; gross: number; alloc: number; leak: number; total: number };
export const zero = (): Tot => ({ heads: 0, hours: 0, batch: 0, demo: 0, half: 0, ctc: 0, gross: 0, alloc: 0, leak: 0, total: 0 });
export function add(t: Tot, r: AggRow) {
  const c = (r.data.calc ?? {}) as Partial<Calc>, d = r.data;
  if (!r.sid.startsWith('GRP:')) t.heads += 1;
  t.hours += Number(d.hours) || 0; t.batch += Number(d.batch) || 0; t.demo += Number(d.demo) || 0; t.half += Number(d.half) || 0;
  t.ctc += c.ctc ?? 0; t.gross += c.gross ?? 0; t.alloc += c.alloc ?? 0; t.leak += c.leak ?? 0; t.total += c.total ?? 0;
}
export function sum(rows: AggRow[]): Tot { const t = zero(); for (const r of rows) add(t, r); return t; }
export const pct = (a: number, b: number) => (b ? (a / b) * 100 : 0);
/** Work allocation by project (through the location -> project map). Allocation entered without a location, or to an unmapped location, is shown as such. */
export function byProject(rows: AggRow[], locs: { loc: string; project: string }[]) {
  const map = new Map(locs.map((l) => [l.loc, l.project]));
  const proj = new Map<string, number>(), loc = new Map<string, number>();
  for (const r of rows) for (const a of (r.data.alloc ?? []) as Alloc[]) {
    const amt = Number(a.amt) || 0; if (!amt) continue;
    const l = a.loc || 'No location entered';
    loc.set(l, (loc.get(l) ?? 0) + amt);
    const p = a.loc ? map.get(a.loc) || 'Unmapped location' : 'No location entered';
    proj.set(p, (proj.get(p) ?? 0) + amt);
  }
  const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
  return { projects: sort(proj), locations: sort(loc).map(([l, v]) => [l, v, map.get(l) ?? ''] as [string, number, string]) };
}
