import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { readBook, parseBank, parseCardSheet, parseCardStatement, parsePayroll } from '@/lib/finImport';

export const maxDuration = 60;

/** One upload for everything: the file type is detected from its sheets and headers. */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) throw new HttpError(400, 'Choose a file');
  if (file.size > 8 * 1024 * 1024) throw new HttpError(400, 'File is larger than 8 MB');
  const grp = String(form.get('grp') ?? '').trim().toUpperCase();
  let wb;
  try { wb = readBook(await file.arrayBuffer()); } catch { throw new HttpError(400, 'Could not read this file — upload the Excel (.xlsx) file'); }
  const done: string[] = [];

  const kind = String(form.get('kind') ?? '');
  const payroll = kind === 'payroll' ? parsePayroll(wb) : null;
  const cardSheet = kind === 'payroll' ? parseCardSheet(wb) : null;
  const bank = kind === 'bank' ? parseBank(wb) : null;
  const cardStmt = kind === 'card' ? parseCardStatement(wb, grp) : null;
  const WRONG: Record<string, string> = {
    bank: 'This file does not look like a Federal Bank statement (no Date · Withdrawals · Deposits columns). Check the statement type you picked.',
    card: 'This file does not look like a credit card statement (no Date · Transaction Details · Amount columns). Check the statement type you picked.',
    payroll: 'This workbook has no PAYROLL REGISTER sheet. Check the statement type you picked.',
  };
  if (!WRONG[kind]) throw new HttpError(400, 'Pick which statement you are uploading');
  if ((kind === 'bank' && !bank) || (kind === 'card' && !cardStmt) || (kind === 'payroll' && !payroll)) throw new HttpError(400, WRONG[kind]);

  if (bank) {
    let added = 0;
    for (const b of bank) {
      const r = await sql`INSERT INTO fin_bank (d, p, t, ref, wd, dep, bal, dedupe) VALUES (${b.d}, ${b.p}, ${b.t}, ${b.ref}, ${b.wd}, ${b.dep}, ${b.bal}, ${b.dedupe}) ON CONFLICT (dedupe) DO NOTHING`;
      added += r.count;
    }
    done.push(`Bank statement: ${added} new transaction${added === 1 ? '' : 's'}, ${bank.length - added} already imported`);
  }
  if (payroll) {
    let added = 0;
    for (const p of payroll) {
      const r = await sql`INSERT INTO fin_payslip (id, fy, m, sid, name, data) VALUES (${p.id}, ${p.fy}, ${p.m}, ${p.sid}, ${p.name}, ${sql.json(p.data as never)}) ON CONFLICT (id) DO NOTHING`;
      added += r.count;
    }
    done.push(`Payroll register: ${added} new payslip${added === 1 ? '' : 's'}, ${payroll.length - added} already there (kept as you edited them)`);
  }
  if (cardSheet) {
    let added = 0;
    for (const c of cardSheet) {
      const r = await sql`INSERT INTO fin_card (id, d, p, dr, cr, grp, dedupe) VALUES (${c.id}, ${c.d}, ${c.p}, ${c.dr}, ${c.cr}, ${c.grp}, ${c.dedupe}) ON CONFLICT DO NOTHING`;
      added += r.count;
    }
    done.push(`Card transactions: ${added} new, ${cardSheet.length - added} already imported`);
  }
  if (cardStmt) {
    let added = 0;
    for (const c of cardStmt) {
      const ym = c.d.slice(0, 7).replace('-', '');
      const [{ n }] = await sql`SELECT count(*)::int AS n FROM fin_card WHERE id LIKE ${'CC-' + ym + '-%'}`;
      let seq = n + 1, id = '';
      for (;;) { id = `CC-${ym}-${String(seq).padStart(3, '0')}`; const [x] = await sql`SELECT 1 FROM fin_card WHERE id = ${id}`; if (!x) break; seq++; }
      const r = await sql`INSERT INTO fin_card (id, d, p, dr, cr, grp, dedupe) VALUES (${id}, ${c.d}, ${c.p}, ${c.dr}, ${c.cr}, ${c.grp}, ${c.dedupe}) ON CONFLICT (dedupe) DO NOTHING`;
      added += r.count;
    }
    done.push(`Card statement ${cardStmt[0]?.grp ?? ''}: ${added} new transaction${added === 1 ? '' : 's'}, ${cardStmt.length - added} already imported`);
  }
  if (!done.length) throw new HttpError(400, 'This file was not recognised. Upload the Federal Bank statement, the YES Bank card statement, or the F2 workbook.');
  await audit(user.id, 'fin_import', { file: file.name, done });
  return NextResponse.json({ ok: true, summary: done.join(' · ') });
});
