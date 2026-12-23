import 'server-only';
import { sql } from './db';

export const VERTICALS = ['Connectadot', 'Clefverse', 'Artico', 'Pitone'] as const;
export const VCOLOR: Record<string, string> = { Connectadot: '#2A5BD6', Clefverse: '#F59E0B', Artico: '#10B981', Pitone: '#8B5CF6' };
export const COUNTRIES: { name: string; cur: string }[] = [
  { name: 'Australia', cur: 'AUD' }, { name: 'UK', cur: 'GBP' }, { name: 'New Zealand', cur: 'NZD' }, { name: 'Ireland', cur: 'EUR' },
  { name: 'USA', cur: 'USD' }, { name: 'Canada', cur: 'CAD' }, { name: 'India', cur: 'INR' }, { name: 'UAE', cur: 'AED' },
  { name: 'Saudi Arabia', cur: 'SAR' }, { name: 'Sweden', cur: 'SEK' }, { name: 'Papua New Guinea', cur: 'PGK' },
];
export const CURRENCIES = ['INR', 'AUD', 'GBP', 'NZD', 'EUR', 'USD', 'CAD', 'AED', 'SAR', 'SEK', 'PGK'];
export const BATCHES = [4, 8, 12, 24];
export const STATUSES = ['Active', 'New Admission', 'Inactive', 'Needs update'] as const;

export type Customer = {
  id: number; cas_id: string; name: string; start_date: string | null; inactive_date: string | null;
  subjects: number; rate: number; batch: number; country: string | null; currency: string;
  invoice_override: number | null; verticals: Record<string, string>; status: string; notes: string;
  vlines: VLine[] | null;
};
export type VLine = { vertical: string; subjects: number; rate: number; batch: number };
export const CUSTOMER_COLS = sql`id, cas_id, name, start_date, inactive_date, subjects, rate, batch, country, currency, invoice_override, verticals, status, notes, vlines`;

/** Today's date in India, as YYYY-MM-DD. */
export function istToday() { return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10); }
export function istMonth() { return istToday().slice(0, 7); }

type Priced = Pick<Customer, 'subjects' | 'rate' | 'batch' | 'invoice_override'> & { vlines?: VLine[] | null };
export const lineAmount = (l: VLine) => Math.round(l.subjects * l.rate * l.batch * 100) / 100;
export const invoiceOf = (c: Priced) =>
  c.invoice_override != null ? c.invoice_override : c.vlines?.length ? Math.round(c.vlines.reduce((s, l) => s + lineAmount(l), 0) * 100) / 100 : Math.round(c.subjects * c.rate * c.batch * 100) / 100;
/** Each vertical's share of one student's invoice (same currency as the invoice). Without per-vertical prices the invoice is shared equally. */
export function verticalShares(c: Priced & { verticals: Record<string, string> }): Record<string, number> {
  if (c.vlines?.length) { const o: Record<string, number> = {}; for (const l of c.vlines) o[l.vertical] = (o[l.vertical] ?? 0) + lineAmount(l); const sm = Object.values(o).reduce((a, b) => a + b, 0), fin = invoiceOf(c); if (c.invoice_override != null && sm > 0) for (const k of Object.keys(o)) o[k] = (o[k] / sm) * fin; return o; }
  const vs = VERTICALS.filter((v) => c.verticals?.[v] === 'Active'); const t = invoiceOf(c);
  return Object.fromEntries(vs.map((v) => [v, t / vs.length]));
}

export type Rates = { map: Record<string, number>; day: string | null; fetchedAt: string | null; source: string };
/** The rate of the day: the latest fetched on or before today (or before the given date). */
let lastTry = 0;
/** After 10:00 India time, if today's rate is not stored yet (the scheduler missed), fetch it once. Never overwrites a rate already stored for the day. */
async function ensureTodayRate() {
  const ist = new Date(Date.now() + 5.5 * 3600_000);
  if (ist.getUTCHours() < 10 || Date.now() - lastTry < 10 * 60_000) return;
  const [has] = await sql<{ n: number }[]>`SELECT count(*)::int n FROM ins_fx WHERE day = ${istToday()}`;
  if (has.n) return;
  lastTry = Date.now();
  try { await fetchRatesNow(); } catch { /* keep using the last stored rate */ }
}
export async function getRates(onOrBefore?: string): Promise<Rates> {
  if (!onOrBefore) await ensureTodayRate();
  const d = onOrBefore ?? istToday();
  const rows = await sql<{ currency: string; rate: number; day: string; fetched_at: string; source: string }[]>`
    SELECT DISTINCT ON (currency) currency, rate, day, fetched_at, source FROM ins_fx WHERE day <= ${d} ORDER BY currency, day DESC`;
  const map: Record<string, number> = { INR: 1 };
  let day: string | null = null, fetchedAt: string | null = null, source = '';
  for (const r of rows) { map[r.currency] = Number(r.rate); if (!day || r.day > day) { day = r.day; fetchedAt = String(r.fetched_at); source = r.source; } }
  return { map, day, fetchedAt, source };
}
export const inrOf = (amount: number, cur: string, rates: Record<string, number>) => Math.round(amount * (rates[cur] ?? 0));
export const hoursPerMonth = (c: Pick<Customer, 'subjects' | 'batch'> & { vlines?: VLine[] | null }) => c.vlines?.length ? c.vlines.reduce((s, l) => s + l.subjects * l.batch, 0) : c.subjects * c.batch;

/** Fetches INR per unit for each currency from the market data source and stores it for today (India date). */
export async function fetchRatesNow(): Promise<{ day: string; count: number; source: string }> {
  const syms = CURRENCIES.filter((c) => c !== 'INR');
  const r = await fetch(`${process.env.FX_API_URL || 'https://api.frankfurter.dev/v1/latest'}?base=INR&symbols=${syms.join(',')}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Rate source answered ${r.status}`);
  const j = (await r.json()) as { rates?: Record<string, number> };
  const day = istToday();
  let n = 0;
  for (const [cur, perInr] of Object.entries(j.rates ?? {})) {
    if (!perInr) continue;
    const rate = Math.round((1 / perInr) * 1e6) / 1e6;
    await sql`INSERT INTO ins_fx (day, currency, rate, source) VALUES (${day}, ${cur}, ${rate}, 'frankfurter (ECB)')
      ON CONFLICT (day, currency) DO UPDATE SET rate = EXCLUDED.rate, source = EXCLUDED.source, fetched_at = now() WHERE ins_fx.source <> 'frankfurter (ECB)'`;
    n++;
  }
  if (!n) throw new Error('The rate source sent no rates');
  return { day, count: n, source: 'frankfurter (ECB)' };
}

export function ymd(s: unknown) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null; }
export function cleanCustomer(b: Record<string, unknown>) {
  const cas = String(b.cas_id ?? '').trim().toUpperCase(), name = String(b.name ?? '').trim();
  if (!/^[A-Z0-9-]{3,20}$/.test(cas)) throw new Error(`CAS ID "${b.cas_id}" is not valid`);
  if (!name) throw new Error(`Name is missing for ${cas}`);
  const subjects = Math.max(0, Math.round(Number(b.subjects ?? 1))), rate = Number(b.rate ?? 0), batch = Math.round(Number(b.batch ?? 4));
  if (!Number.isFinite(rate) || rate < 0 || rate > 1e6) throw new Error(`Rate is not valid for ${cas}`);
  if (!BATCHES.includes(batch)) throw new Error(`Batch for ${cas} must be 4, 8, 12 or 24`);
  const country = b.country ? String(b.country) : null;
  if (country && !COUNTRIES.some((c) => c.name === country)) throw new Error(`Unknown country for ${cas}`);
  const currency = String(b.currency || COUNTRIES.find((c) => c.name === country)?.cur || 'INR');
  if (!CURRENCIES.includes(currency)) throw new Error(`Unknown currency for ${cas}`);
  let status = String(b.status ?? 'New Admission');
  if (!(STATUSES as readonly string[]).includes(status)) throw new Error(`Unknown status for ${cas}`);
  const vin = (b.verticals ?? {}) as Record<string, string>;
  const verticals: Record<string, string> = {};
  for (const v of VERTICALS) if (vin[v] === 'Active' || vin[v] === 'Inactive') verticals[v] = vin[v];
  const start_date = ymd(b.start_date), inactive_date = ymd(b.inactive_date);
  let vlines: VLine[] | null = null;
  if (Array.isArray(b.vlines) && b.vlines.length) {
    vlines = (b.vlines as Record<string, unknown>[]).map((l) => ({ vertical: String(l.vertical), subjects: Math.max(0, Math.round(Number(l.subjects))), rate: Number(l.rate), batch: Math.round(Number(l.batch)) }));
    for (const l of vlines) {
      if (!(VERTICALS as readonly string[]).includes(l.vertical)) throw new Error(`Unknown vertical for ${cas}`);
      if (!Number.isFinite(l.rate) || l.rate < 0 || l.rate > 1e6 || !Number.isFinite(l.subjects)) throw new Error(`Rate or subjects not valid for ${cas}`);
      if (!BATCHES.includes(l.batch)) throw new Error(`Batch for ${cas} must be 4, 8, 12 or 24`);
    }
    if (new Set(vlines.map((l) => l.vertical)).size !== vlines.length) throw new Error(`${cas} has the same vertical twice`);
    for (const l of vlines) verticals[l.vertical] = 'Active';
  }
  const ov = b.invoice_override === null || b.invoice_override === undefined || b.invoice_override === '' ? null : Number(b.invoice_override);
  const out = vlines
    ? { cas_id: cas, name, start_date, inactive_date, subjects: vlines.reduce((a, l) => a + l.subjects, 0), rate: vlines[0].rate, batch: vlines[0].batch, country, currency, invoice_override: ov, verticals, vlines, status, notes: String(b.notes ?? '').slice(0, 500) }
    : { cas_id: cas, name, start_date, inactive_date, subjects, rate, batch, country, currency, invoice_override: ov, verticals, vlines, status, notes: String(b.notes ?? '').slice(0, 500) };
  // A record with no country, no price and no inactive date is only a placeholder (a CAS ID put in and not filled; older former students without a start date are left as they are): it is tagged "Needs update", never counted as active, new or inactive.
  const blank = !!out.start_date && !out.country && invoiceOf(out) <= 0 && !out.inactive_date;
  if (blank) out.status = 'Needs update';
  else if (out.status === 'Needs update') out.status = 'New Admission';
  return out;
}

/** The month that is open for invoicing. Created for the current month the first time. */
export async function openMonth(): Promise<string> {
  const [m] = await sql<{ month: string }[]>`SELECT month FROM ins_months WHERE status = 'open' ORDER BY month LIMIT 1`;
  if (m) return m.month;
  const first = `${istMonth()}-01`;
  await sql`INSERT INTO ins_months (month) VALUES (${first}) ON CONFLICT DO NOTHING`;
  return first;
}
export const monthLabel = (m: string) => new Date(`${m.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export function nextMonth(m: string) { const d = new Date(`${m.slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); }

export type Snap = { cas_id: string; name: string; country: string | null; currency: string; invoice: number; rate: number; inr: number; status: string; verticals: Record<string, string>; vinr?: Record<string, number> };
