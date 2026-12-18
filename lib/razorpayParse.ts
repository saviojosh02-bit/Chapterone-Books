import * as XLSX from 'xlsx';

/** Reads the combined Razorpay report (payments, refunds and settlements in one sheet). Server-side only. */
export type RzPayment = { id: string; at: string; month: string; amount: number; fee: number; gst: number; settlement_id: string; method: string };
export type RzRefund = { id: string; at: string; month: string; amount: number; settlement_id: string };
export type RzSettlement = { id: string; at: string; month: string; amount: number; utr: string };
export type RzReport = { name: string; rows: number; payments: RzPayment[]; refunds: RzRefund[]; settlements: RzSettlement[]; ignored: number; credits: Record<string, number> };

type Cell = string | number | boolean | null | undefined;
const key = (v: Cell) => String(v ?? '').trim().toLowerCase();
const num = (v: Cell) => { const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[₹,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
const pad = (n: number) => String(n).padStart(2, '0');

/** dd/mm/yyyy hh:mm:ss (as Razorpay writes it, India time) or an Excel date → ISO timestamp with +05:30 and its month. */
function when(v: Cell): { at: string; month: string } | null {
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86400000));
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, day = d.getUTCDate();
    return { at: `${y}-${pad(m)}-${pad(day)}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}+05:30`, month: `${y}-${pad(m)}-01` };
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return { at: `${m[3]}-${pad(+m[2])}-${pad(+m[1])}T${pad(+(m[4] ?? 0))}:${m[5] ?? '00'}:${m[6] ?? '00'}+05:30`, month: `${m[3]}-${pad(+m[2])}-01` };
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return { at: `${m[1]}-${m[2]}-${m[3]}T${m[4] ?? '00'}:${m[5] ?? '00'}:${m[6] ?? '00'}+05:30`, month: `${m[1]}-${m[2]}-01` };
  return null;
}

const NEED = ['entity_id', 'type', 'amount', 'fee', 'tax', 'created_at'];

export function parseRazorpay(buf: ArrayBuffer, name: string): RzReport {
  const wb = XLSX.read(buf, { type: 'array', cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error('The file has no sheet');
  const grid = XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: '' });
  const hi = grid.findIndex((r) => r.some((c) => key(c) === 'entity_id') && r.some((c) => key(c) === 'type'));
  if (hi < 0) throw new Error('This does not look like the Razorpay combined report (no entity_id and type columns). Download the payments and settlements report from the Razorpay dashboard.');
  const head = grid[hi].map(key);
  const col = (n: string) => head.indexOf(n);
  const miss = NEED.filter((n) => col(n) < 0);
  if (miss.length) throw new Error(`The report is missing the column${miss.length > 1 ? 's' : ''}: ${miss.join(', ')}`);
  const c = Object.fromEntries(['entity_id', 'type', 'debit', 'credit', 'amount', 'fee', 'tax', 'created_at', 'settlement_id', 'settlement_utr', 'method'].map((n) => [n, col(n)]));
  const out: RzReport = { name, rows: 0, payments: [], refunds: [], settlements: [], ignored: 0, credits: {} };
  const bad: string[] = [];
  for (let i = hi + 1; i < grid.length; i++) {
    const r = grid[i];
    const id = String(r[c.entity_id] ?? '').trim(), type = key(r[c.type]);
    if (!id && !type) continue;
    out.rows++;
    const w = when(r[c.created_at]);
    if (!w) { bad.push(`row ${i + 1}: unreadable date`); continue; }
    const get = (n: string) => (c[n] >= 0 ? r[c[n]] : '');
    if (type === 'payment') {
      const amount = num(r[c.amount]), fee = num(r[c.fee]), gst = num(r[c.tax]), credit = c.credit >= 0 ? num(r[c.credit]) : amount - fee;
      if (!id.startsWith('pay_')) { bad.push(`row ${i + 1}: payment id missing`); continue; }
      if (Math.abs(amount - fee - credit) > 0.02) bad.push(`${id}: fee does not equal amount less credit`);
      if (gst > fee + 0.005) bad.push(`${id}: GST is more than the fee`);
      out.payments.push({ id, at: w.at, month: w.month, amount, fee, gst, settlement_id: String(get('settlement_id') ?? '').trim(), method: String(get('method') ?? '').trim() });
      const sid = String(get('settlement_id') ?? '').trim();
      if (sid) out.credits[sid] = Math.round(((out.credits[sid] ?? 0) + credit) * 100) / 100;
    } else if (type === 'settlement') {
      const amount = num(r[c.debit]) || num(r[c.amount]);
      out.settlements.push({ id, at: w.at, month: w.month, amount, utr: String(get('settlement_utr') ?? '').trim() });
    } else if (type === 'refund') {
      const amount = num(r[c.debit]) || num(r[c.amount]);
      out.refunds.push({ id, at: w.at, month: w.month, amount, settlement_id: String(get('settlement_id') ?? '').trim() });
    } else out.ignored++;
  }
  if (bad.length) throw new Error(`The report has ${bad.length} row${bad.length > 1 ? 's' : ''} that do not add up, for example ${bad.slice(0, 3).join('; ')}`);
  if (!out.payments.length && !out.settlements.length && !out.refunds.length) throw new Error('No payments or settlements found in this file');
  return out;
}
