import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { Snap } from '../payentry';
import { BOLD_B64, LOGO_B64, REG_B64 } from './assets';
import { rupeesInWords } from './words';

export type SlipPerson = { sid: string; name: string; work_type: string; role: string; doj: string; account: string };
export type SlipEntry = { snap: Snap; actualPayDate: string };

const W = 612, H = 792, L = 36, R = 576;
const INK = rgb(0.12, 0.14, 0.19), MUTED = rgb(0.42, 0.45, 0.52), LINE = rgb(0.83, 0.85, 0.88), GREEN = rgb(0.91, 0.97, 0.93), ACCENT = rgb(0.18, 0.8, 0.44), BAND = rgb(0.96, 0.965, 0.975);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const inr = (n: number) => '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (x: number) => `${Math.round(x * 10000) / 100}%`;
const title = (s: string) => s.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
export const monthLong = (m: string) => { const [y, mo] = m.split('-').map(Number); return `${MONTHS[mo - 1]} ${y}`; };
const dmy = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : '-'; };
const daysIn = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
export function slipFileName(name: string, month: string) {
  const [y, mo] = month.split('-').map(Number);
  return `${title(name).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')}_${MONTHS[mo - 1]}_${y}_Payslip.pdf`;
}

type Line = { label: string; amount: number | null; note?: string };

/** The earnings and deductions lines for a person, from their approved payroll entry. Net = gross earnings − total deductions. */
export function slipLines(p: SlipPerson, s: Snap): { earn: Line[]; ded: Line[]; gross: number; totalDed: number } {
  const earn: Line[] = [], ded: Line[] = [];
  const contractor = p.work_type !== 'Employee';
  if (s.structure === 'Handbook CTC') {
    const q = Math.round(s.base * (1 + s.hra + s.sa + s.na) * 100) / 100;
    const hra = Math.round(s.base * s.hra * 100) / 100, sa = Math.round(s.base * s.sa * 100) / 100;
    earn.push({ label: 'Base Pay', amount: s.base }, { label: `House Rent Allowance (${pct(s.hra)})`, amount: hra }, { label: `Special Allowance (${pct(s.sa)})`, amount: sa },
      { label: `Network Allowance (${pct(s.na)})`, amount: Math.round((q - s.base - hra - sa) * 100) / 100 });
  } else if (s.structure === 'Fixed Monthly Gross') earn.push({ label: 'Fixed Monthly Gross', amount: s.final - s.bonus });
  else earn.push({ label: contractor ? 'Professional Fees' : 'Pay for the Month', amount: Math.round((s.final - s.bonus) * 100) / 100 });
  earn.push({ label: 'Bonus', amount: s.bonus });
  if (s.release) earn.push({ label: 'Retention Released', amount: s.release });
  if (s.fnf) earn.push({ label: 'Final Settlement', amount: s.fnf });
  if (s.adjust > 0) earn.push({ label: 'Adjustment', amount: s.adjust });

  if (!contractor || s.epf) ded.push(s.epf ? { label: 'Employee PF', amount: s.epf } : { label: 'Employee PF', amount: null, note: 'Not Applicable' });
  if (!contractor || s.lwf) ded.push({ label: 'Employee Welfare Fund', amount: s.lwf });
  if (!contractor || s.pt) ded.push({ label: 'Professional Tax', amount: s.pt });
  if (contractor || s.tds) ded.push({ label: s.tds_pct ? `TDS (${pct(s.tds_pct)})` : 'TDS', amount: s.tds });
  if (s.ret_treat === 'Payroll Hold' && s.ret) ded.push({ label: `Retention (${pct(s.ret_pct)})`, amount: s.ret });
  if (s.other_ded) ded.push({ label: 'Other Deductions', amount: s.other_ded });
  if (s.salary_hold) ded.push({ label: 'Salary Hold', amount: s.salary_hold });
  if (s.adjust < 0) ded.push({ label: 'Adjustment', amount: -s.adjust });
  const gross = earn.reduce((t, l) => t + (l.amount ?? 0), 0), totalDed = ded.reduce((t, l) => t + (l.amount ?? 0), 0);
  return { earn, ded, gross: Math.round(gross * 100) / 100, totalDed: Math.round(totalDed * 100) / 100 };
}

export async function payslipPdf(p: SlipPerson, e: SlipEntry, month: string): Promise<Uint8Array> {
  const s = e.snap;
  const { earn, ded, gross, totalDed } = slipLines(p, s);
  const net = Math.round((gross - totalDed) * 100) / 100;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const reg = await doc.embedFont(Buffer.from(REG_B64, 'base64'), { subset: false });
  const bold = await doc.embedFont(Buffer.from(BOLD_B64, 'base64'), { subset: false });
  const logo = await doc.embedPng(Buffer.from(LOGO_B64, 'base64'));
  doc.setTitle(`Payslip ${monthLong(month)} ${title(p.name)}`); doc.setCreator('Chapterone Academy LLP'); doc.setProducer('Chapterone Books');
  const pg = doc.addPage([W, H]);

  // Top-based drawing helpers so the layout reads like the page: y is the distance from the top edge.
  const text = (t: string, x: number, top: number, size: number, f: PDFFont, color = INK, align: 'l' | 'r' | 'c' = 'l') => {
    const w = f.widthOfTextAtSize(t, size); const xx = align === 'r' ? x - w : align === 'c' ? x - w / 2 : x;
    pg.drawText(t, { x: xx, y: H - top - size * 0.78, size, font: f, color });
  };
  const hline = (top: number, x1 = L, x2 = R, dash = false) => pg.drawLine({ start: { x: x1, y: H - top }, end: { x: x2, y: H - top }, thickness: 0.6, color: LINE, dashArray: dash ? [2, 2] : undefined });
  const rrect = (x: number, top: number, w: number, h: number, r: number, o: { fill?: ReturnType<typeof rgb>; stroke?: boolean; tl?: boolean; tr?: boolean; bl?: boolean; br?: boolean }) => {
    const c = { tl: o.tl ?? true, tr: o.tr ?? true, bl: o.bl ?? true, br: o.br ?? true };
    const d = `M ${c.tl ? r : 0} 0 H ${w - (c.tr ? r : 0)} ${c.tr ? `A ${r} ${r} 0 0 1 ${w} ${r}` : ''} V ${h - (c.br ? r : 0)} ${c.br ? `A ${r} ${r} 0 0 1 ${w - r} ${h}` : ''} H ${c.bl ? r : 0} ${c.bl ? `A ${r} ${r} 0 0 1 0 ${h - r}` : ''} V ${c.tl ? r : 0} ${c.tl ? `A ${r} ${r} 0 0 1 ${r} 0` : ''} Z`;
    pg.drawSvgPath(d, { x, y: H - top, color: o.fill, borderColor: o.stroke ? LINE : undefined, borderWidth: o.stroke ? 0.8 : 0 });
  };

  // Header: logo and company on the left; the month label and the month share the right edge.
  pg.drawImage(logo, { x: L, y: H - 36 - 47, width: 50, height: 47 });
  text('Chapterone Academy LLP', 98, 38, 17, bold);
  ['Heavenly plaza, J8 Padamughal, Vazhakkala', 'Ernakulam, Kerala 682021, India'].forEach((t, i) => text(t, 98, 62 + i * 12, 8, reg, MUTED));
  text('Payslip For the Month', R, 40, 9, reg, MUTED, 'r');
  text(monthLong(month), R, 56, 13, bold, INK, 'r');
  hline(100);

  // Employee summary: label, colon and value sit on three fixed columns.
  text('EMPLOYEE SUMMARY', L, 118, 8.5, bold, MUTED);
  const contractor = p.work_type !== 'Employee';
  const payDate = e.actualPayDate ? dmy(e.actualPayDate) : dmy(s.std_pay_date);
  const rows: [string, string][] = [['Employee Name', title(p.name)], ['Designation', p.role || '-'], [contractor ? 'Contractor ID' : 'Employee ID', p.sid], ['Date of Joining', dmy(p.doj)], ['Pay Period', monthLong(month)], ['Scheduled Pay Date', payDate]];
  rows.forEach(([k, v], i) => { const t = 142 + i * 22; text(k, L, t, 9, reg, MUTED); text(':', 146, t, 9, reg, MUTED); text(v, 160, t, 9, reg); });

  // Net pay card: green top with an accent bar, white bottom with the day counts. Values share the right edge.
  const cx = 336, cw = R - cx, ct = 112, ch = 138;
  rrect(cx, ct, cw, ch, 10, { fill: rgb(1, 1, 1), stroke: true });
  rrect(cx, ct, cw, 74, 10, { fill: GREEN, bl: false, br: false });
  pg.drawRectangle({ x: cx, y: H - ct - 56, width: 3, height: 38, color: ACCENT });
  text(inr(net), cx + 22, ct + 18, 21, bold);
  text('Total Net Pay', cx + 22, ct + 50, 8.5, reg, MUTED);
  hline(ct + 74, cx + 14, R - 14, true);
  text('Calendar Days', cx + 22, ct + 90, 8.5, reg, MUTED); text(String(daysIn(month)), R - 22, ct + 90, 9, bold, INK, 'r');
  text('LOP Days', cx + 22, ct + 112, 8.5, reg, MUTED); text('0', R - 22, ct + 112, 9, bold, INK, 'r');

  hline(272);
  text('Bank Account No', L, 288, 9, reg, MUTED); text(':', 146, 288, 9, reg, MUTED); text(p.account || '-', 160, 288, 9, reg);

  // Earnings and deductions: two halves, each with a label column and an amount column that ends on a fixed right edge.
  const bx = L, bt = 322, bw = R - L, n = Math.max(earn.length, ded.length, 5);
  const top0 = bt + 48, step = 25, bandH = 44, bh = 48 + n * step + 14 + bandH;
  rrect(bx, bt, bw, bh, 10, { fill: rgb(1, 1, 1), stroke: true });
  const lx = bx + 16, ax = bx + 262, dx = bx + 282 + 4, dax = R - 16;
  text('EARNINGS', lx, bt + 18, 9, bold); text('AMOUNT', ax, bt + 19, 8, bold, INK, 'r');
  text('DEDUCTIONS', dx, bt + 18, 9, bold); text('AMOUNT', dax, bt + 19, 8, bold, INK, 'r');
  hline(bt + 36, bx + 12, R - 12, true);
  earn.forEach((l, i) => { const t = top0 + i * step; text(l.label, lx, t, 9, reg); text(l.amount == null ? (l.note ?? '') : inr(l.amount), ax, t, 9, reg, INK, 'r'); });
  ded.forEach((l, i) => { const t = top0 + i * step; text(l.label, dx, t, 9, reg); l.amount == null ? text(l.note ?? '', dax, t, 8, reg, MUTED, 'r') : text(inr(l.amount), dax, t, 9, reg, INK, 'r'); });
  const bandTop = bt + bh - bandH;
  rrect(bx + 0.4, bandTop, bw - 0.8, bandH - 0.4, 10, { fill: BAND, tl: false, tr: false });
  text('Gross Earnings', lx, bandTop + 16, 9.5, bold); text(inr(gross), ax, bandTop + 16, 9.5, bold, INK, 'r');
  text('Total Deductions', dx, bandTop + 16, 9.5, bold); text(inr(totalDed), dax, bandTop + 16, 9.5, bold, INK, 'r');

  // Net payable bar.
  const nt = bt + bh + 18, nh = 46;
  rrect(bx, nt, bw, nh, 10, { fill: rgb(1, 1, 1), stroke: true });
  rrect(R - 170, nt + 0.4, 169.6, nh - 0.8, 10, { fill: GREEN, tl: false, bl: false });
  text('TOTAL NET PAYABLE', lx, nt + 12, 9, bold); text('Gross Earnings - Total Deductions', lx, nt + 27, 8, reg, MUTED);
  text(inr(net), R - 16, nt + 16, 12, bold, INK, 'r');
  text(`Amount In Words : ${rupeesInWords(net)}`, L, nt + nh + 16, 9, reg);
  hline(nt + nh + 40);
  text('-- This is a system-generated document. --', W / 2, H - 56, 8, reg, MUTED, 'c');
  return doc.save();
}
