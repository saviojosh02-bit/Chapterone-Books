// Month helpers. Months are 'YYYY-MM'; DB stores the first of the month.
export const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function currentMonth(): string {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000); // IST
  return d.toISOString().slice(0, 7);
}
export function isMonth(m: unknown): m is string {
  return typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
}
export function monthStart(m: string) { return `${m}-01`; }
export function addMonths(m: string, n: number) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
export function nextMonthStart(m: string) { return monthStart(addMonths(m, 1)); }
export function monthLabel(m: string) {
  const [y, mo] = m.split('-').map(Number);
  return `${MONTHS_SHORT[mo - 1]} ${y}`;
}
/** Financial year (Apr–Mar). FY "2026" = Apr 2026 – Mar 2027. */
export function fyOf(m: string) {
  const [y, mo] = m.split('-').map(Number);
  return mo >= 4 ? y : y - 1;
}
export function fyLabel(fy: number) { return `FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')}`; }
export function fyMonths(fy: number) { return Array.from({ length: 12 }, (_, i) => addMonths(`${fy}-04`, i)); }
export function quarterOf(m: string) { // 1..4 within FY
  const mo = Number(m.split('-')[1]);
  return Math.floor(((mo + 8) % 12) / 3) + 1;
}
export function quarterMonths(fy: number, q: number) { return fyMonths(fy).slice((q - 1) * 3, q * 3); }

export type Period = { from: string; to: string; label: string; months: string[] }; // from inclusive, to exclusive (dates)
export function periodFrom(opts: { fy?: number; q?: number; month?: string }): Period {
  if (opts.month && isMonth(opts.month)) {
    return { from: monthStart(opts.month), to: nextMonthStart(opts.month), label: monthLabel(opts.month), months: [opts.month] };
  }
  const fy = opts.fy ?? fyOf(currentMonth());
  const months = opts.q ? quarterMonths(fy, opts.q) : fyMonths(fy);
  return {
    from: monthStart(months[0]), to: nextMonthStart(months[months.length - 1]),
    label: opts.q ? `Q${opts.q} ${fyLabel(fy)}` : fyLabel(fy), months,
  };
}
