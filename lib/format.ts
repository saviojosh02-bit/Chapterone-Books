const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export function money(n: number | null | undefined, opts?: { whole?: boolean }) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return (opts?.whole ? inr0 : inr).format(n);
}
export function pct(n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return `${(n * 100).toFixed(1)}%`;
}
export function round2(n: number) { return Math.round(n * 100) / 100; }
export function fmtDate(d: string) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}
