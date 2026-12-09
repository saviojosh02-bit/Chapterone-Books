// Pure helpers for statement import (used in the browser and on the server).

export type Cell = string | number | boolean | null;
export type DateFmt = 'DMY' | 'MDY' | 'YMD';
export type ColumnMap = {
  headerRow: number;          // 0-based index of header row in sheet
  date: number;               // column index
  description: number;
  reference: number | null;
  mode: 'single' | 'split';
  amount: number | null;      // single mode
  invert: boolean;            // single mode: flip sign
  drcr: number | null;        // optional Dr/Cr indicator column (single mode)
  debit: number | null;       // split mode: money out / card charge
  credit: number | null;      // split mode: money in / card credit
  dateFmt: DateFmt;
};

export type ParsedRow = {
  source_row: number;          // 1-based row number in the sheet
  orig_date: string; description: string; reference: string; orig_amount: string;
  txn_date: string | null;     // ISO
  amount: number | null;       // bank: signed (+ in, - out); card: signed (+ charge, - credit)
  raw: Record<string, Cell>;
  skip?: string;               // reason when skipped
};

const MON: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += y >= 70 ? 1900 : 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return dt.toISOString().slice(0, 10);
}

export function parseDate(v: Cell, fmt: DateFmt): string | null {
  if (v === null || v === '' || typeof v === 'boolean') return null;
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) { // Excel serial date
      const ms = Math.round((v - 25569) * 86400 * 1000);
      return new Date(ms).toISOString().slice(0, 10);
    }
    return null;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/. ]([A-Za-z]{3,9})[-/., ]+(\d{2,4})/);
  if (m && MON[m[2].toLowerCase().slice(0, 3)]) return iso(+m[3], MON[m[2].toLowerCase().slice(0, 3)], +m[1]);
  m = s.match(/^([A-Za-z]{3,9})[ -](\d{1,2}),?[ -](\d{2,4})/);
  if (m && MON[m[1].toLowerCase().slice(0, 3)]) return iso(+m[3], MON[m[1].toLowerCase().slice(0, 3)], +m[2]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const a = +m[1], b = +m[2], y = +m[3];
    if (fmt === 'MDY') return iso(y, a, b);
    if (fmt === 'YMD') return iso(a, b, y);
    return iso(y, b, a);
  }
  return null;
}

export function parseAmount(v: Cell): number | null {
  if (v === null || v === '' || typeof v === 'boolean') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  let s = String(v).trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/\bdr\.?$/i.test(s)) { s = s.replace(/\bdr\.?$/i, ''); }
  if (/\bcr\.?$/i.test(s)) { s = s.replace(/\bcr\.?$/i, ''); }
  s = s.replace(/[₹$,\s]|INR|Rs\.?/gi, '');
  if (s.endsWith('-')) { neg = true; s = s.slice(0, -1); }
  if (!/^[-+]?\d*\.?\d+$/.test(s)) return null;
  const n = Number(s) * (neg ? -1 : 1);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

const txt = (v: Cell) => (v === null || v === undefined ? '' : String(v).trim());

export function guessHeaderRow(rows: Cell[][]): number {
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const cells = rows[i].map(txt).filter(Boolean);
    if (cells.length >= 3 && cells.some((c) => /date/i.test(c)) && cells.some((c) => /(amount|debit|credit|withdraw|deposit|particular|description|narration|details|merchant)/i.test(c))) return i;
  }
  return 0;
}

export function guessColumns(header: Cell[], kind: 'bank' | 'card'): Omit<ColumnMap, 'headerRow' | 'dateFmt'> {
  const h = header.map((c) => txt(c).toLowerCase());
  const find = (...res: RegExp[]) => { for (const re of res) { const i = h.findIndex((x) => re.test(x)); if (i >= 0) return i; } return -1; };
  const date = find(/^(txn|tran|transaction)?\s*date$/, /^date/, /(txn|transaction|posting) date/, /date/);
  const description = find(/particular/, /narration/, /description/, /merchant/, /details/, /remark/);
  const reference = find(/tran(saction)? ?id/, /ref/, /chq|cheque/, /utr/);
  const debit = find(/withdraw/, /^debit/, /debit amount/, /dr amount/, /^debit$/, /debit/);
  const credit = find(/deposit/, /^credit/, /credit amount/, /cr amount/, /credit/);
  const amount = find(/^amount/, /amount/, /^net/);
  const drcr = find(/^(dr|cr) ?\/ ?(cr|dr)$/, /^type$/, /dr\/cr|cr\/dr/);
  const split = debit >= 0 && credit >= 0 && debit !== credit;
  void kind;
  return {
    date: Math.max(date, 0), description: Math.max(description, 0), reference: reference >= 0 ? reference : null,
    mode: split ? 'split' : 'single', amount: split ? null : (amount >= 0 ? amount : null), invert: false,
    drcr: !split && drcr >= 0 ? drcr : null, debit: split ? debit : null, credit: split ? credit : null,
  };
}

/** Converts sheet rows into parsed rows. Bank amounts: + deposit / - withdrawal. Card amounts: + charge / - credit. */
export function parseRows(rows: Cell[][], fmtRows: string[][], map: ColumnMap, kind: 'bank' | 'card'): ParsedRow[] {
  const header = rows[map.headerRow]?.map((c, i) => txt(c) || `Column ${i + 1}`) ?? [];
  const out: ParsedRow[] = [];
  for (let i = map.headerRow + 1; i < rows.length; i++) {
    const r = rows[i]; const f = fmtRows[i] ?? [];
    if (!r || r.every((c) => txt(c) === '')) continue;
    const raw: Record<string, Cell> = {};
    header.forEach((h, j) => { if (txt(r[j]) !== '') raw[h] = f[j] ?? r[j]; });
    const description = txt(r[map.description]);
    const reference = map.reference !== null ? txt(f[map.reference] ?? r[map.reference]) : '';
    const orig_date = txt(f[map.date] ?? r[map.date]);
    const txn_date = parseDate(r[map.date], map.dateFmt);
    let amount: number | null = null; let orig_amount = '';
    if (map.mode === 'split') {
      const d = map.debit !== null ? parseAmount(r[map.debit]) : null;
      const c = map.credit !== null ? parseAmount(r[map.credit]) : null;
      orig_amount = [d ? `Dr ${txt(f[map.debit!] ?? r[map.debit!])}` : '', c ? `Cr ${txt(f[map.credit!] ?? r[map.credit!])}` : ''].filter(Boolean).join(' ');
      if (d && c) amount = null; else if (d) amount = -Math.abs(d); else if (c) amount = Math.abs(c);
      if (amount !== null && kind === 'card') amount = -amount; // card: debit = charge (+)
    } else if (map.amount !== null) {
      const a = parseAmount(r[map.amount]);
      orig_amount = txt(f[map.amount] ?? r[map.amount]);
      if (a !== null) {
        let signed = a;
        const ind = map.drcr !== null ? txt(r[map.drcr]).toLowerCase() : txt(r[map.amount]).toLowerCase();
        if (/\bcr\b|credit|^c$/.test(ind)) signed = kind === 'bank' ? Math.abs(a) : -Math.abs(a);
        else if (/\bdr\b|debit|^d$/.test(ind)) signed = kind === 'bank' ? -Math.abs(a) : Math.abs(a);
        amount = map.invert ? -signed : signed;
      }
      if (orig_amount && map.drcr !== null) orig_amount += ` ${txt(r[map.drcr])}`;
    }
    const row: ParsedRow = { source_row: i + 1, orig_date, description, reference, orig_amount, txn_date, amount, raw };
    if (!txn_date) row.skip = orig_date ? `Unreadable date “${orig_date}”` : 'No date';
    else if (amount === null || amount === 0) row.skip = 'No amount';
    else if (!description) row.skip = 'No description';
    out.push(row);
  }
  return out;
}

export function dedupeKey(r: { txn_date: string; amount: number; description: string; reference: string }) {
  return [r.txn_date, Math.abs(r.amount).toFixed(2), r.amount < 0 ? 'D' : 'C', r.description.toLowerCase().replace(/\s+/g, ' ').trim(), r.reference.toLowerCase().trim()].join('|');
}

export function guessCardType(description: string, signed: number): 'purchase' | 'refund' | 'payment' {
  if (signed > 0) return 'purchase';
  return /payment|thank ?you|autopay|auto ?debit|received|neft|imps|upi|bbps|bill ?pay/i.test(description) ? 'payment' : 'refund';
}
