import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { readBook, parseBank, parseCardSheet, parseCardSettlements, parseWorkbookBankIds, parseCardStatement, parsePayroll } from '@/lib/finImport';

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
  const [{ t0 }] = await sql`SELECT clock_timestamp() AS t0`;

  const kind = String(form.get('kind') ?? '');
  const payroll = kind === 'payroll' ? parsePayroll(wb, file.name) : null;
  const cardSheet = kind === 'cardmap' || kind === 'cardraw' ? parseCardSheet(wb) : null;
  const bank = kind === 'bank' ? parseBank(wb) : null;
  const cardStmt = kind === 'card' ? parseCardStatement(wb, grp) : null;
  const WRONG: Record<string, string> = {
    bank: 'This file does not look like a Federal Bank statement (no Date · Withdrawals · Deposits columns). Check the statement type you picked.',
    card: 'This file does not look like a credit card statement (no Date · Transaction Details · Amount columns). Check the statement type you picked.',
    payroll: 'This file does not look like the payroll register (no Staff ID · Net Payable columns). Check the file you picked.',
    cardmap: 'This workbook has no Credit Card Mapping sheet. Check the statement type you picked.',
    cardraw: 'This workbook has no Credit Card Mapping sheet. Check the statement type you picked.',
  };
  if (!WRONG[kind]) throw new HttpError(400, 'Pick which statement you are uploading');
  if ((kind === 'bank' && !bank) || (kind === 'card' && !cardStmt) || (kind === 'payroll' && !payroll) || ((kind === 'cardmap' || kind === 'cardraw') && !cardSheet)) throw new HttpError(400, WRONG[kind]);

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
      const r = await sql`INSERT INTO fin_payslip (id, fy, m, sid, name, data) SELECT ${p.id}, ${p.fy}, ${p.m}, ${p.sid}, ${p.name}, ${sql.json(p.data as never)} WHERE NOT EXISTS (SELECT 1 FROM fin_payslip WHERE sid = ${p.sid} AND m = ${p.m}) ON CONFLICT (id) DO NOTHING`;
      added += r.count;
    }
    done.push(`Payroll register ${payroll[0]?.m ?? ''}: ${added} new payslip${added === 1 ? '' : 's'}, ${payroll.length - added} already there (kept as you edited them)`);
  }
  if (cardSheet && kind === 'cardraw') {
    // transactions only: nothing is mapped and nothing is linked to a bank payment — you map each one yourself
    let added = 0;
    for (const c of cardSheet) {
      const r = await sql`INSERT INTO fin_card (id, d, p, dr, cr, grp, dedupe) VALUES (${c.id}, ${c.d}, ${c.p}, ${c.dr}, ${c.cr}, ${c.grp}, ${c.dedupe}) ON CONFLICT DO NOTHING`;
      added += r.count;
    }
    done.push(`Card transactions: ${added} new (all unmapped), ${cardSheet.length - added} already imported`);
  } else if (cardSheet) {
    // 1. find the bank payments the workbook refers to (BANK-000103 …) inside the imported Federal Bank statement
    const wbBank = parseWorkbookBankIds(wb), bankDb: Record<string, number | null> = {};
    const findBank = async (ref: string) => {
      if (ref in bankDb) return bankDb[ref];
      const w = wbBank[ref]; let id: number | null = null;
      if (w) {
        const hit = await sql`SELECT id FROM fin_bank WHERE d = ${w.d} AND wd = ${w.wd} AND p = ${w.p} ORDER BY id LIMIT 2`;
        const any = hit.length ? hit : await sql`SELECT id FROM fin_bank WHERE d = ${w.d} AND wd = ${w.wd} ORDER BY id LIMIT 2`;
        if (any.length === 1 || (any.length && hit.length)) id = any[0].id as number;
      }
      return (bankDb[ref] = id);
    };
    const sets = parseCardSettlements(wb);
    // 2. statement-level settlements: which bank payment paid how much of which statement
    const stmt: Record<string, { net: number; ids: string[] }> = {};
    for (const c of cardSheet) { const o = (stmt[c.grp] = stmt[c.grp] || { net: 0, ids: [] }); o.net += c.dr - c.cr; o.ids.push(c.id); }
    const paidBy: Record<string, number | null> = {}, byBank = new Map<number, { grp: string; amt: number }[]>();
    let missing = 0;
    for (const g of Object.keys(stmt)) {
      const ls = sets.filter((x) => x.grp === g), found: { id: number; d: string; amt: number }[] = [];
      for (const l of ls) { const id = await findBank(l.bankRef); if (id) found.push({ id, d: l.d, amt: l.amt }); else missing++; }
      for (const f of found) byBank.set(f.id, [...(byBank.get(f.id) ?? []), { grp: g, amt: f.amt }]);
      const paid = found.reduce((t, f) => t + f.amt, 0);
      paidBy[g] = found.length && Math.abs(paid - stmt[g].net) <= 10 ? found.sort((a, b) => a.d.localeCompare(b.d) || a.id - b.id).pop()!.id : null;
    }
    // 3. the card transactions themselves, with the mapping typed in the workbook (never over what you already mapped here)
    let added = 0, filled = 0, kept = 0;
    for (const c of cardSheet) {
      const data = { bu: c.bu, dept: c.dept, cat: c.cat, am: c.am, note: c.note ?? '' };
      const [ex] = await sql`SELECT dedupe, data FROM fin_card WHERE id = ${c.id}`;
      if (ex && ex.dedupe !== c.dedupe) { kept++; continue; }
      if (!ex) {
        await sql`INSERT INTO fin_card (id, d, p, dr, cr, grp, paid, data, dedupe) VALUES (${c.id}, ${c.d}, ${c.p}, ${c.dr}, ${c.cr}, ${c.grp}, ${paidBy[c.grp] ?? null}, ${sql.json(data as never)}, ${c.dedupe})`;
        added++;
      } else if (!(ex.data && (ex.data as Record<string, string>).dept)) {
        await sql`UPDATE fin_card SET data = ${sql.json(data as never)}, paid = COALESCE(paid, ${paidBy[c.grp] ?? null}), updated_by = ${user.id}, updated_at = now() WHERE id = ${c.id}`;
        filled++;
      } else kept++;
    }
    let linked = 0;
    for (const [bankId, st] of byBank) {
      const cards = st.flatMap((x) => stmt[x.grp].ids);
      const data = { cls: 'card', cards, stm: st, note: 'Reconciled with the statement (from the F2 workbook)' };
      const r = await sql`INSERT INTO fin_bank_map (bank_id, data, updated_by) VALUES (${bankId}, ${sql.json(data as never)}, ${user.id}) ON CONFLICT (bank_id) DO NOTHING`;
      linked += r.count;
    }
    done.push(`Card transactions: ${added} new, ${filled} filled in from the workbook mapping, ${kept} left as they were · ${linked} bank card-bill payments linked to their statements${missing ? ` · ${missing} bank payments not found (import the Federal Bank statement first)` : ''}`);
  }
  if (cardStmt) {
    let added = 0;
    for (const c of cardStmt) {
      const ym = c.d.slice(0, 7).replace('-', '');
      const [{ n }] = await sql`SELECT count(*)::int AS n FROM fin_card WHERE id LIKE ${'CC-' + ym + '-%'}`;
      let seq = n + 1, id = '';
      for (;;) { id = `CC-${ym}-${String(seq).padStart(3, '0')}`; const [x] = await sql`SELECT 1 FROM fin_card WHERE id = ${id}`; if (!x) break; seq++; }
      const r = await sql`INSERT INTO fin_card (id, d, p, dr, cr, grp, dedupe, data) VALUES (${id}, ${c.d}, ${c.p}, ${c.dr}, ${c.cr}, ${c.grp}, ${c.dedupe}, ${sql.json((c.pay ? { pay: 1 } : {}) as never)}) ON CONFLICT (dedupe) DO NOTHING`;
      added += r.count;
    }
    done.push(`Card statement ${cardStmt[0]?.grp ?? ''}: ${added} new transaction${added === 1 ? '' : 's'}, ${cardStmt.length - added} already imported`);
  }
  if (!done.length) throw new HttpError(400, 'This file was not recognised. Upload the Federal Bank statement, the YES Bank card statement, or the F2 workbook.');
  const summary = done.join(' · ');
  const [imp] = await sql`INSERT INTO fin_import (kind, filename, summary, imported_by) VALUES (${kind}, ${file.name.slice(0, 200)}, ${summary}, ${user.id}) RETURNING id`;
  await sql`UPDATE fin_bank SET batch = ${imp.id} WHERE batch IS NULL AND created_at >= ${t0}`;
  await sql`UPDATE fin_card SET batch = ${imp.id} WHERE batch IS NULL AND created_at >= ${t0}`;
  await sql`UPDATE fin_payslip SET batch = ${imp.id} WHERE batch IS NULL AND created_at >= ${t0}`;
  await audit(user.id, 'fin_import', { file: file.name, done });
  return NextResponse.json({ ok: true, summary });
});
