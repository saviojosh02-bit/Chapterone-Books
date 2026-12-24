import 'server-only';
import * as XLSX from 'xlsx';

/** Parsers for the Banking · Expenses · Payroll workspace imports.
 *  Federal Bank statement, YES Bank card statement, and the F2 workbook
 *  (PAYROLL REGISTER + Credit Card Mapping sheets). */

type Cell = string | number | boolean | Date | null;
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function ymd(v: Cell): string | null {
  if (v == null || v === '') return null;
  if (v instanceof Date) {
    const d = new Date(v.getTime() + 12 * 3600e3); // SheetJS builds dates at local midnight; noon avoids TZ slips
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[A-Za-z]*[-/ ,]+(\d{2,4})/);
  if (m) { const mi = MON.indexOf(m[2].toUpperCase()); if (mi >= 0) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${String(mi + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; } }
  return null;
}
export function num(v: Cell): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v).replace(/[₹,\s]/g, '').replace(/(Dr|Cr)$/i, '');
  if (!s || s === '-' || /^#/.test(s)) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
const txt = (v: Cell) => (v == null ? '' : v instanceof Date ? (ymd(v) ?? '') : String(v).trim());
const norm = (s: Cell) => txt(s).toLowerCase().replace(/\s+/g, ' ');

function rows(ws: XLSX.WorkSheet): Cell[][] {
  return XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: null, blankrows: false });
}
function findHeader(r: Cell[][], test: (h: string[]) => boolean, max = 40) {
  for (let i = 0; i < Math.min(r.length, max); i++) { const h = r[i].map(norm); if (test(h)) return i; }
  return -1;
}

export function readBook(buf: ArrayBuffer) {
  return XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: true });
}

const BU_FULL: [RegExp, string][] = [
  [/connectadot/i, 'Connectadot Learning'], [/artico/i, 'Artico The School'], [/clef/i, 'Clef Music Learning'],
  [/pitone/i, 'Pitone'], [/chapterone/i, 'Chapterone Academy'],
];
export function buName(v: Cell): string | null {
  const s = txt(v).split(/[;,/]/)[0].trim();
  if (!s) return null;
  for (const [re, n] of BU_FULL) if (re.test(s)) return n;
  return s;
}

// ---------- Federal Bank statement ----------
export type BankRow = { d: string; p: string; t: string; ref: string; wd: number; dep: number; bal: number | null; dedupe: string };
export function parseBank(wb: XLSX.WorkBook): BankRow[] | null {
  for (const name of wb.SheetNames) {
    const r = rows(wb.Sheets[name]);
    const hi = findHeader(r, (h) => h.includes('date') && h.some((x) => x.startsWith('withdrawal')) && h.some((x) => x.startsWith('deposit')));
    if (hi < 0) continue;
    const h = r[hi].map(norm), col = (f: (x: string) => boolean) => h.findIndex(f);
    const cD = col((x) => x === 'date' || x === 'txn date' || x === 'transaction date'), cP = col((x) => x.startsWith('particular') || x === 'description' || x === 'narration');
    const cT = col((x) => x === 'tran type' || x === 'type'), cR = col((x) => x === 'tran id' || x.includes('ref'));
    const cW = col((x) => x.startsWith('withdrawal')), cDe = col((x) => x.startsWith('deposit')), cB = col((x) => x === 'balance');
    const out: BankRow[] = [];
    for (const row of r.slice(hi + 1)) {
      const d = ymd(row[cD]); if (!d) continue;
      const wd = num(row[cW]) ?? 0, dep = num(row[cDe]) ?? 0; if (!wd && !dep) continue;
      const p = txt(row[cP]), t = cT >= 0 ? txt(row[cT]) : '', ref = cR >= 0 ? txt(row[cR]) : '', bal = cB >= 0 ? num(row[cB]) : null;
      out.push({ d, p, t, ref, wd, dep, bal, dedupe: `${d}|${ref}|${wd}|${dep}|${bal ?? ''}|${ref ? '' : p}` });
    }
    return out;
  }
  return null;
}

// ---------- Credit card ----------
export type CardRow = { id: string; d: string; p: string; dr: number; cr: number; grp: string; dedupe: string; bu?: string; dept?: string; cat?: string; am?: string; note?: string; banks?: string[] };
const toMonth = (v: Cell) => { const d = ymd(v); return d ? d.slice(0, 7) : ''; };
/** Credit Card Mapping sheet of the F2 workbook, with the mapping already filled in there:
 *  vertical, department, category, accrual month, and the bank payment(s) that settled it. */
export function parseCardSheet(wb: XLSX.WorkBook): CardRow[] | null {
  const ws = wb.Sheets['Credit Card Mapping']; if (!ws) return null;
  const r = rows(ws), hi = findHeader(r, (h) => h.includes('card transaction id'));
  if (hi < 0) return null;
  const h = r[hi].map(norm), c = (s: string) => h.indexOf(s);
  const out: CardRow[] = [];
  for (const row of r.slice(hi + 1)) {
    const id = txt(row[c('card transaction id')]), d = ymd(row[c('card transaction date')]);
    if (!id || !d) continue;
    const dr = num(row[c('debit amount')]) ?? 0, cr = num(row[c('credit amount')]) ?? 0;
    const grp = txt(row[c('settlement group id')]) || `YESBANK-${MON[+d.slice(5, 7) - 1]}${d.slice(0, 4)}`;
    const banks = txt(row[c('linked bank transaction id')]).split(/[;,]/).map((x) => x.trim()).filter(Boolean);
    out.push({
      id, d, p: txt(row[c('particulars / merchant')]), dr, cr, grp, dedupe: `wb|${id}`,
      bu: buName(row[c('business unit')]) ?? '', dept: txt(row[c('department')]), cat: txt(row[c('expense category')]),
      am: toMonth(row[c('accrual month')]) || d.slice(0, 7), note: txt(row[c('purpose / mapping notes')]), banks,
    });
  }
  return out;
}
export type Settlement = { grp: string; bankRef: string; d: string; amt: number; desc: string };
/** The statement table on the right of the Credit Card Mapping sheet: which bank payment settled which statement, and how much. */
export function parseCardSettlements(wb: XLSX.WorkBook): Settlement[] {
  const ws = wb.Sheets['Credit Card Mapping']; if (!ws) return [];
  const r = rows(ws), hi = findHeader(r, (h) => h.includes('card transaction id'));
  if (hi < 0) return [];
  const h = r[hi].map(norm), g = h.indexOf('settlement group'), b = h.indexOf('bank transaction id');
  if (g < 0 || b < 0) return [];
  const dt = h.indexOf('bank payment date'), am = h.lastIndexOf('bank settlement amount'), ds = h.indexOf('bank description');
  const out: Settlement[] = [];
  for (const row of r.slice(hi + 1)) {
    const grp = txt(row[g]), bankRef = txt(row[b]), amt = num(row[am]);
    if (!grp || !bankRef || amt == null) continue;
    out.push({ grp, bankRef, d: ymd(row[dt]) ?? '', amt, desc: ds >= 0 ? txt(row[ds]) : '' });
  }
  return out;
}
/** BANK-000103 style ids used inside the workbook → date, amount, narration, so each can be found in the imported statement. */
export function parseWorkbookBankIds(wb: XLSX.WorkBook): Record<string, { d: string; wd: number; p: string }> {
  const name = wb.SheetNames.find((n) => /bank statement/i.test(n)); if (!name) return {};
  const rowsB = parseBank({ SheetNames: [name], Sheets: { [name]: wb.Sheets[name] } } as XLSX.WorkBook) ?? [];
  const out: Record<string, { d: string; wd: number; p: string }> = {};
  for (const b of rowsB) if (/^BANK-\d+$/.test(b.ref) && b.wd) out[b.ref] = { d: b.d, wd: b.wd, p: b.p };
  return out;
}
/** YES Bank RazorpayX card statement: Date · Transaction Details · Merchant Category · Amount (… Dr / … Cr). */
export function parseCardStatement(wb: XLSX.WorkBook, grp: string): (Omit<CardRow, 'id'> & { pay?: boolean })[] | null {
  for (const name of wb.SheetNames) {
    const r = rows(wb.Sheets[name]);
    const hi = findHeader(r, (h) => h.some((x) => x === 'date' || x === 'transaction date') && h.some((x) => x.includes('amount')) && h.some((x) => x.includes('detail') || x.includes('description') || x.includes('particular')));
    if (hi < 0) continue;
    const h = r[hi].map(norm), col = (f: (x: string) => boolean) => h.findIndex(f);
    const cD = col((x) => x === 'date' || x === 'transaction date'), cP = col((x) => x.includes('detail') || x.includes('description') || x.includes('particular'));
    const cA = col((x) => x.includes('amount')), cDC = col((x) => x === 'dr/cr' || x === 'type' || x === 'cr/dr');
    const parsed: { d: string; p: string; ref: string; dr: number; cr: number; pay: boolean }[] = [];
    for (const row of r.slice(hi + 1)) {
      const d = ymd(row[cD]); if (!d) continue;
      const raw = txt(row[cA]), amt = num(row[cA]); if (!amt) continue;
      const flag = (raw.match(/(Dr|Cr)\s*$/i)?.[1] ?? (cDC >= 0 ? txt(row[cDC]) : 'Dr')).toLowerCase();
      const details = txt(row[cP]);
      const ref = details.match(/Ref\.?\s*No\.?\s*:?\s*([A-Za-z0-9]+)/i)?.[1] ?? '';
      const p = details.replace(/\(?\s*Ref\.?\s*No\.?\s*:?\s*[A-Za-z0-9]+\s*\)?/i, '').replace(/\s+/g, ' ').trim() || details;
      const isCr = flag.startsWith('cr');
      // card payments received from the bank are kept (flagged), so the statement lists every line; they are not purchases or refunds
      const pay = isCr && /payment|repayment|autopay|thank you|bbps/i.test(details);
      parsed.push({ d, p, ref, dr: isCr ? 0 : Math.abs(amt), cr: isCr ? Math.abs(amt) : 0, pay });
    }
    if (!parsed.length) return [];
    const last = parsed.map((x) => x.d).sort().pop()!;
    const g = grp || `YESBANK-${MON[+last.slice(5, 7) - 1]}${last.slice(0, 4)}`;
    return parsed.map((x) => ({ d: x.d, p: x.p, dr: x.dr, cr: x.cr, grp: g, pay: x.pay, dedupe: `yes|${x.d}|${x.ref || x.p}|${x.dr}|${x.cr}` }));
  }
  return null;
}

// ---------- Payroll register ----------
const PAY_COLS: Record<string, string> = {
  'fy': 'fy', 'payroll month': 'm', 'staff id': 'sid', 'employee name': 'name', 'work type': 'wt', 'role': 'role', 'business unit': 'bu',
  'base / earnings': 'base', 'allowances': 'allow', 'gross pay': 'gross', 'other deductions': 'oded', 'tds %': 'tdsp', 'tds amount': 'tds',
  'retention %': 'retp', 'retention amount': 'ret', 'retention cash treatment': 'rett', 'employee pf': 'epf', 'employer pf': 'erpf',
  'professional tax': 'pt', 'welfare/lwf': 'lwf', 'other compliance': 'oc', 'salary hold amount': 'hold', 'retention release': 'rel',
  'exit/fnf adjustment': 'fnf', 'net payable': 'net', 'approval status': 'appr', 'payment status': 'pst', 'standard pay date': 'spd',
  'employer cost / ctc': 'ctc', 'payroll link id': 'id', 'final gross pay': 'gross', 'salary hold': 'hold', 'master status': 'ms', 'actual pay date': 'apd',
};
const PAY_TEXT = new Set(['ms', 'apd', 'fy', 'm', 'sid', 'name', 'wt', 'role', 'bu', 'rett', 'appr', 'pst', 'spd', 'id']);
export type PayRow = { id: string; fy: string; m: string; sid: string; name: string; data: Record<string, unknown> };
const MONTHS_LONG = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** The payroll register: any sheet with Staff ID … Net Payable headers. Month comes from a Payroll Month column, else the month named in the file name, else the month before the pay date. */
export function parsePayroll(wb: XLSX.WorkBook, fileName = ''): PayRow[] | null {
  const names = ['PAYROLL REGISTER', ...wb.SheetNames.filter((n) => n !== 'PAYROLL REGISTER')];
  let r: Cell[][] = [], hi = -1;
  for (const n of names) { const ws = wb.Sheets[n]; if (!ws) continue; r = rows(ws); hi = findHeader(r, (h) => h.includes('staff id') && h.includes('net payable')); if (hi >= 0) break; }
  if (hi < 0) return null;
  const h = r[hi].map(norm), idx: [number, string][] = [];
  h.forEach((x, i) => { const k = PAY_COLS[x]; if (k && !idx.some(([, kk]) => kk === k)) idx.push([i, k]); });
  const fm = MONTHS_LONG.findIndex((m) => new RegExp('(^|[^a-z])' + m, 'i').test(fileName.replace(/^.*[\\/]/, '')));
  const out: PayRow[] = [];
  for (const row of r.slice(hi + 1)) {
    const o: Record<string, unknown> = {};
    for (const [i, k] of idx) {
      const v = row[i];
      if (k === 'm') o.m = ymd(v)?.slice(0, 7) ?? null;
      else if (k === 'bu') o.bu = buName(v);
      else if (k === 'spd' || k === 'apd') o[k] = ymd(v) ?? (txt(v) || null);
      else if (PAY_TEXT.has(k)) o[k] = txt(v) || null;
      else o[k] = num(v);
    }
    if (!o.sid) continue;
    if (!o.m) {
      const sp = typeof o.spd === 'string' && /^\d{4}-\d{2}/.test(o.spd) ? o.spd : null;
      if (!sp) continue;
      let y = +sp.slice(0, 4), mo = +sp.slice(5, 7) - 1;
      if (fm >= 0) { if (fm > mo) y -= 1; mo = fm; } else { mo -= 1; if (mo < 0) { mo = 11; y -= 1; } }
      o.m = `${y}-${String(mo + 1).padStart(2, '0')}`;
    }
    if (!(+(o.gross as number) || +(o.net as number))) continue; // nothing to pay this month
    if (o.base == null) o.base = o.gross ?? 0;
    if (o.id == null) o.id = `PR-${o.m}-${o.sid}`;
    const fy = (o.fy as string) || (() => { const y = +String(o.m).slice(0, 4), s = +String(o.m).slice(5) >= 4 ? y : y - 1; return `FY${String(s).slice(2)}-${String(s + 1).slice(2)}`; })();
    out.push({ id: o.id as string, fy, m: o.m as string, sid: o.sid as string, name: (o.name as string) || '', data: { ...o, fy } });
  }
  return out;
}
