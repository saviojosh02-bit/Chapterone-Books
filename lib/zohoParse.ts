import * as XLSX from 'xlsx';

/** Reads a Zoho Books export (.xls / .xlsx) and returns its total, row count and period. Server-side only. */
export type ZohoFile = {
  name: string;
  kind: 'account_transactions' | 'sales_by_customer' | 'generic';
  rows: number;
  total: number;
  from: string | null; // ISO date
  to: string | null;
  basis: 'accrual' | 'cash' | null; // as stated in the report title, when it says so
};

type Cell = string | number | boolean | null | undefined;
const norm = (v: Cell) => String(v ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
const toNum = (v: Cell) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v ?? '').replace(/[₹,\s]/g, '').replace(/^\((.*)\)$/, '-$1');
  if (s === '' || !/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
};
const pad = (n: number) => String(n).padStart(2, '0');
function toIso(v: Cell): string | null {
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return null;
}
const round2 = (n: number) => Math.round(n * 100) / 100;

export function parseZoho(buf: ArrayBuffer, name: string): ZohoFile {
  let wb: XLSX.WorkBook;
  try { wb = XLSX.read(buf, { type: 'array' }); } catch { throw new Error(`${name}: this is not a readable Excel file`); }
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error(`${name}: the file has no sheet`);
  const grid = XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: null, blankrows: false });
  const title = String(grid[0]?.[0] ?? '');
  const basis = /basis\s*:\s*cash/i.test(title) ? 'cash' : /basis\s*:\s*accrual/i.test(title) ? 'accrual' : null;
  const hi = grid.findIndex((r) => r.filter((c) => c != null && c !== '').length >= 3 && r.some((c) => ['date', 'customer_name', 'payment_date', 'invoice_date'].includes(norm(c))));
  if (hi < 0) throw new Error(`${name}: could not find the column headings`);
  const head = grid[hi].map(norm);
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const data = grid.slice(hi + 1);

  // Sales by Customer (Sole Proprietorship)
  const cName = col('customer_name'), cSales = col('sales_with_tax', 'sales');
  if (cName >= 0 && cSales >= 0) {
    let total = 0, rows = 0;
    for (const r of data) { const v = toNum(r[cSales]); if (!r[cName] || v == null) continue; total += v; rows++; }
    const p = title.match(/from\s+(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})\s+to\s+(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})/i);
    return { name, kind: 'sales_by_customer', rows, total: round2(total), from: p ? toIso(p[1]) : null, to: p ? toIso(p[2]) : null, basis };
  }

  // Account Transactions (LLP)
  const cDate = col('date'), cDr = col('debit'), cCr = col('credit'), cGrp = col('account_group', 'account_type');
  if (cDate >= 0 && cDr >= 0 && cCr >= 0) {
    let total = 0, rows = 0, from: string | null = null, to: string | null = null;
    for (const r of data) {
      const d = toIso(r[cDate]); if (!d) continue;
      if (cGrp >= 0 && norm(r[cGrp]) !== 'income') continue;
      total += (toNum(r[cCr]) ?? 0) - (toNum(r[cDr]) ?? 0); rows++;
      if (!from || d < from) from = d; if (!to || d > to) to = d;
    }
    return { name, kind: 'account_transactions', rows, total: round2(total), from, to, basis };
  }

  // Any other Zoho export with a clear amount column (e.g. payments received)
  const cAmt = col('amount', 'payment_amount', 'amount_received', 'received_amount', 'paid_amount', 'total');
  const cD2 = col('date', 'payment_date', 'invoice_date');
  if (cAmt >= 0) {
    let total = 0, rows = 0, from: string | null = null, to: string | null = null;
    for (const r of data) {
      const v = toNum(r[cAmt]); if (v == null) continue;
      total += v; rows++;
      const d = cD2 >= 0 ? toIso(r[cD2]) : null;
      if (d) { if (!from || d < from) from = d; if (!to || d > to) to = d; }
    }
    return { name, kind: 'generic', rows, total: round2(total), from, to, basis };
  }
  throw new Error(`${name}: columns not recognised (found: ${head.filter(Boolean).slice(0, 10).join(', ')}). Send this file so the import can be taught its format.`);
}
