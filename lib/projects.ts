import { sql } from '@/lib/db';

export type AllocLine = { month: string; sid: string; who: string; grp: string; status: string; loc: string; project: string; amt: number; est: boolean };
/** Every work-allocation split in the payroll calculation history, one line each, with the project its work location belongs to. */
export async function allocLines(status: string): Promise<AllocLine[]> {
  const r = await sql<{ month: string; sid: string; who: string; grp: string; status: string; loc: string; project: string; amt: string; est: boolean }[]>`
    SELECT c.month, c.sid, COALESCE(a->>'sid', c.sid) AS who, c.grp, c.status, COALESCE(a->>'loc','') AS loc, COALESCE(l.project,'') AS project, (a->>'amt') AS amt, COALESCE((a->>'est')::boolean,false) AS est
    FROM pay_calc c CROSS JOIN LATERAL jsonb_array_elements(COALESCE(c.data->'alloc','[]'::jsonb)) a LEFT JOIN pay_loc l ON l.loc = a->>'loc'
    WHERE (${status} = 'All' OR c.status = ${status}) AND COALESCE((a->>'amt')::numeric,0) <> 0 ORDER BY c.month`;
  return r.map((x) => ({ ...x, amt: Number(x.amt) }));
}
export const NO_LOC = 'No location entered';
export type Matrix = { months: string[]; rows: { key: string; sub: string; by: Record<string, number>; est: Record<string, number>; total: number }[]; colTotal: Record<string, number>; grand: number };
/** Sum the lines by a key (project or work location) and month. `est` is the part of each cell that comes from an equal split. */
export function matrix(lines: AllocLine[], keyOf: (l: AllocLine) => string, subOf: (key: string) => string = () => ''): Matrix {
  const months = [...new Set(lines.map((l) => l.month))].sort();
  const m = new Map<string, { by: Record<string, number>; est: Record<string, number>; total: number }>(), colTotal: Record<string, number> = {};
  let grand = 0;
  for (const l of lines) {
    const k = keyOf(l); const e = m.get(k) ?? { by: {}, est: {}, total: 0 }; m.set(k, e);
    e.by[l.month] = (e.by[l.month] ?? 0) + l.amt; e.total += l.amt; if (l.est) e.est[l.month] = (e.est[l.month] ?? 0) + l.amt;
    colTotal[l.month] = (colTotal[l.month] ?? 0) + l.amt; grand += l.amt;
  }
  return { months, rows: [...m.entries()].map(([key, v]) => ({ key, sub: subOf(key), ...v })).sort((a, b) => b.total - a.total), colTotal, grand };
}
