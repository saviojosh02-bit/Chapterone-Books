import * as XLSX from 'xlsx';

export type Sheet = { name: string; header: string[]; rows: (string | number | null)[][] };
const safe = (n: string) => n.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet';

/** Downloads one Excel file with a sheet per table. */
export function downloadXlsx(filename: string, sheets: Sheet[]) {
  const wb = XLSX.utils.book_new(); const used = new Set<string>();
  sheets.forEach((s, i) => {
    let nm = safe(s.name || `Sheet ${i + 1}`); let k = 2; while (used.has(nm)) nm = safe(`${s.name} ${k++}`); used.add(nm);
    const ws = XLSX.utils.aoa_to_sheet([s.header, ...s.rows]);
    ws['!cols'] = s.header.map((h, c) => ({ wch: Math.min(40, Math.max(h.length, ...s.rows.slice(0, 200).map((r) => String(r[c] ?? '').length)) + 2) }));
    XLSX.utils.book_append_sheet(wb, ws, nm);
  });
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

/** A table cell as text, or as a number when it is one ("₹5,07,232", "1,234", "82%", "+329"). */
export function cellValue(t: string): string | number {
  const s = t.replace(/\s+/g, ' ').trim();
  const n = s.replace(/[₹,%\s]/g, '').replace('−', '-');
  return /^[+-]?\d+(\.\d+)?$/.test(n) && s !== '' ? Number(n) : s;
}
export const stamp = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
