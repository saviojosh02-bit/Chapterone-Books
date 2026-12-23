export async function call(url: string, method: string, body?: unknown): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  try {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, data: j } : { ok: false, error: j.error ?? 'Something went wrong' };
  } catch { return { ok: false, error: 'Could not reach the server' }; }
}
export const inrFmt = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const VCOLOR: Record<string, string> = { Connectadot: '#2A5BD6', Clefverse: '#F59E0B', Artico: '#10B981', Pitone: '#8B5CF6' };
export const VERTICALS = ['Connectadot', 'Clefverse', 'Artico', 'Pitone'];
export const COUNTRIES: { name: string; cur: string }[] = [
  { name: 'Australia', cur: 'AUD' }, { name: 'UK', cur: 'GBP' }, { name: 'New Zealand', cur: 'NZD' }, { name: 'Ireland', cur: 'EUR' },
  { name: 'USA', cur: 'USD' }, { name: 'Canada', cur: 'CAD' }, { name: 'India', cur: 'INR' }, { name: 'UAE', cur: 'AED' },
  { name: 'Saudi Arabia', cur: 'SAR' }, { name: 'Sweden', cur: 'SEK' }, { name: 'Papua New Guinea', cur: 'PGK' },
];
export const curOf = (country: string) => COUNTRIES.find((c) => c.name === country)?.cur ?? 'INR';
export type Cust = {
  id: number; cas_id: string; name: string; start_date: string | null; inactive_date: string | null;
  subjects: number; rate: number; batch: number; country: string | null; currency: string;
  invoice_override: number | null; verticals: Record<string, string>; status: string; notes: string; vlines: VLine[] | null;
};
export type VLine = { vertical: string; subjects: number; rate: number; batch: number };
export const lineAmount = (l: { subjects: number; rate: number; batch: number }) => Math.round(l.subjects * l.rate * l.batch * 100) / 100;
export const invoiceOf = (c: { subjects: number; rate: number; batch: number; invoice_override: number | null; vlines?: VLine[] | null }) =>
  c.invoice_override != null ? c.invoice_override : c.vlines?.length ? Math.round(c.vlines.reduce((s, l) => s + lineAmount(l), 0) * 100) / 100 : Math.round(c.subjects * c.rate * c.batch * 100) / 100;
export const hoursOf = (c: { subjects: number; batch: number; vlines?: VLine[] | null }) => (c.vlines?.length ? c.vlines.reduce((s, l) => s + l.subjects * l.batch, 0) : c.subjects * c.batch);
export const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
export const dmy = (d: string | null) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
