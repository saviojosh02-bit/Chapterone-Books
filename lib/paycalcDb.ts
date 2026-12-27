import { sql } from '@/lib/db';
import { HttpError } from '@/lib/auth';
import { BLANK, GROUPS, derive, prevMonth, ratesFor, type RateRow, type RowData } from '@/lib/paycalc';

export type CalcRow = { month: string; sid: string; grp: string; status: string; paid: string; data: RowData };

export async function allRates(): Promise<RateRow[]> {
  return sql<RateRow[]>`SELECT kind, bu, rate, to_char(eff,'YYYY-MM-DD') AS eff FROM pay_rate ORDER BY kind, bu, eff`;
}
export async function monthState(month: string): Promise<'Open' | 'Closed' | null> {
  const [m] = await sql<{ state: 'Open' | 'Closed' }[]>`SELECT state FROM pay_month WHERE month = ${month}`;
  return m?.state ?? null;
}
export async function requireOpen(month: string) {
  const st = await monthState(month);
  if (!st) throw new HttpError(404, 'That month has not been started');
  if (st === 'Closed') throw new HttpError(409, 'That month is closed. Reopen it to change it.');
}
/** Re-derive and store one row's calculated block with the rates in force for its month. */
export function withCalc(data: Partial<RowData>, grp: string, month: string, rates: RateRow[]): RowData {
  const d = { ...BLANK, ...data } as RowData;
  d.calc = derive(d, grp, ratesFor(rates, month, grp));
  return d;
}

/**
 * Start a working month: carry the previous month's roster forward (only people who are still Active), with their pay rate,
 * subject, fixed gross, agreed CTC and work allocation. Hours, batch, demo, half-pay, bonus and remarks start empty.
 * Active people who were not in the previous month are added to their vertical with blanks.
 */
export async function startMonth(month: string, userId: number) {
  if (await monthState(month)) throw new HttpError(409, 'That month already exists');
  const rates = await allRates();
  const prev = prevMonth(month);
  const prevRows = await sql<CalcRow[]>`SELECT month, sid, grp, status, paid, data FROM pay_calc WHERE month = ${prev} AND sid NOT LIKE 'GRP:%'`;
  const emps = await sql<{ sid: string; name: string; status: string; work_type: string; role: string; bu: string; data: Record<string, unknown> }[]>`SELECT sid, name, status, work_type, role, bu, data FROM fin_employee`;
  const byId = new Map(emps.map((e) => [e.sid, e]));
  const out: { sid: string; grp: string; data: RowData }[] = [];
  const have = new Set<string>();
  for (const p of prevRows) {
    const e = byId.get(p.sid);
    if (!e || e.status !== 'Active') continue;
    const empRate = Number(e.data.rate);
    const d: RowData = { ...BLANK, name: e.name, wt: e.work_type, role: e.role, bu: p.grp, subject: p.data.subject || String(e.data.subject ?? ''),
      rate: Number.isFinite(empRate) && empRate > 0 ? empRate : p.data.rate, gross: p.data.wt === 'Contractor' ? 0 : p.data.gross, ctc: p.data.wt === 'Employee' ? p.data.ctc : 0,
      base: p.data.base, other: p.grp === 'Chapterone' ? p.data.other : 0, alloc: p.data.wt === 'Contractor' && p.grp !== 'Chapterone' ? [] : p.data.alloc };
    out.push({ sid: p.sid, grp: p.grp, data: d }); have.add(p.sid);
  }
  for (const e of emps) {
    if (e.status !== 'Active' || have.has(e.sid)) continue;
    const groups = e.bu === 'Connectadot + Artico' ? ['Connectadot', 'Artico'] : (GROUPS as readonly string[]).includes(e.bu) ? [e.bu] : [];
    const empRate = Number(e.data.rate);
    for (const g of groups) out.push({ sid: e.sid, grp: g, data: { ...BLANK, name: e.name, wt: e.work_type, role: e.role, bu: g, subject: String(e.data.subject ?? ''), rate: Number.isFinite(empRate) ? empRate : 0 } });
  }
  await sql.begin(async (tx) => {
    await tx`INSERT INTO pay_month (month, state) VALUES (${month}, 'Open')`;
    for (const o of out) {
      const d = withCalc(o.data, o.grp, month, rates);
      await tx`INSERT INTO pay_calc (month, sid, grp, status, data, updated_by) VALUES (${month}, ${o.sid}, ${o.grp}, 'Draft', ${tx.json(d as never)}, ${userId})`;
    }
  });
  return out.length;
}
