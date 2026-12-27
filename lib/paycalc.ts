/** Payroll calculation: groups, statuses, rates and the one formula set used by the worksheet, the server and the dashboard. */
export const GROUPS = ['Connectadot', 'Artico', 'Clefverse', 'Pitone', 'Chapterone'] as const;
export const CALC_STATUSES = ['Draft', 'Approved', 'Hold', 'Declined'] as const;
export const PAID = ['', 'Paid', 'Not paid'] as const;
export type Group = (typeof GROUPS)[number];
/** One work-location split. `est` marks an equal split made where the source gave several areas for one amount; `sid` names the person on vertical-level history (April to June). */
export type Alloc = { loc: string; amt: number; est?: boolean; sid?: string };
export type Rates = { batch: number; demo: number; half: number };
export type Calc = { hoursTotal: number; batchTotal: number; demoTotal: number; halfTotal: number; actual: number; gross: number; total: number; alloc: number; leak: number; ctc: number };
/** What is typed in (everything else is derived). Chapterone uses `base` and `other` only. */
export type RowData = {
  name: string; wt: string; role: string; bu: string; subject: string;
  rate: number; hours: number; batch: number; demo: number; half: number; other: number; base: number;
  gross: number; bonus: number; ctc: number; alloc: Alloc[]; remarks: string; summary?: boolean; calc?: Calc;
};
export const BLANK: RowData = { name: '', wt: '', role: '', bu: '', subject: '', rate: 0, hours: 0, batch: 0, demo: 0, half: 0, other: 0, base: 0, gross: 0, bonus: 0, ctc: 0, alloc: [], remarks: '' };

const n = (x: unknown) => { const v = Number(x); return Number.isFinite(v) ? v : 0; };
const r2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Hours total = rate x hours; batch total = batch hours x batch rate; demo total = demo classes x demo rate; half-pay total = half-pay classes x half rate.
 * Actual class taken = those four + other settlements. Contractors are paid exactly that (gross = actual); employees and partners have a fixed gross.
 * Chapterone staff have base pay + other settlements. Leakage (employees) = total month pay - actual class taken - work allocation;
 * contractors: other settlements - allocation; Chapterone: other settlements not allocated (never below zero). These match the rows of your sheet.
 * Employer cost: contractors and partners = total month pay; employees = the agreed CTC (their gross plus retention benefit and employer costs).
 */
export function derive(d: Partial<RowData>, grp: string, rates: Rates): Calc {
  const hoursTotal = r2(n(d.rate) * n(d.hours)), batchTotal = r2(n(d.batch) * rates.batch), demoTotal = r2(n(d.demo) * rates.demo), halfTotal = r2(n(d.half) * rates.half);
  const chap = grp === 'Chapterone';
  const actual = chap ? r2(n(d.base)) : r2(hoursTotal + batchTotal + demoTotal + halfTotal + n(d.other));
  const gross = chap ? r2(n(d.base) + n(d.other)) : d.wt === 'Contractor' ? actual : r2(n(d.gross));
  const total = r2(gross + n(d.bonus));
  const alloc = r2((d.alloc ?? []).reduce((s, a) => s + n(a.amt), 0));
  const ctc = d.wt === 'Employee' && n(d.ctc) > 0 ? r2(n(d.ctc)) : total;
  // Contractors are paid for classes taken, so only their other settlements can leak. Chapterone staff are fixed pay: only other settlements beyond what is allocated leak.
  const leak = chap ? Math.max(0, r2(n(d.other) - alloc)) : d.wt === 'Contractor' ? r2(n(d.other) - alloc) : r2(total - actual - alloc);
  return { hoursTotal, batchTotal, demoTotal, halfTotal, actual, gross, total, alloc, leak, ctc };
}

/** Month helpers. A working month is paid in the next month (December's working days are released in January). */
export const MONTH_RE = /^\d{4}-\d{2}$/;
export const monthName = (m: string) => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const monthShort = (m: string) => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
export const nextMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };
export const prevMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`; };

export type RateRow = { kind: string; bu: string; rate: number; eff: string };
/** The rate in force for a working month: the latest effective on or before the 1st of that month. */
export function ratesFor(rows: RateRow[], month: string, grp: string): Rates {
  const day = month + '-01';
  const pick = (kind: string, bu: string) => rows.filter((r) => r.kind === kind && r.bu === bu && r.eff <= day).sort((a, b) => (a.eff < b.eff ? 1 : -1))[0]?.rate ?? 0;
  return { batch: pick('batch', grp), demo: pick('demo', ''), half: pick('half', '') };
}
export const fmt = (x: number | null | undefined) => (x == null || x === 0 ? '–' : Math.round(x).toLocaleString('en-IN'));
export const fmtS = (x: number) => (x < 0 ? '−' : '') + Math.abs(Math.round(x)).toLocaleString('en-IN');
