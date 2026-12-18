import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { isMonth, nextMonthStart } from '@/lib/months';
import { parseZoho, type ZohoFile } from '@/lib/zohoParse';
import { clearMirror, type Basis } from '@/lib/revenueImports';

type Stored = { name: string; rows: number; total: number };

/** Creates or replaces the accrual or cash import of one month for one entity. The total is read from the files themselves. */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const fd = await req.formData();
  const entity_id = Number(fd.get('entity_id')), month = String(fd.get('month')), basis = String(fd.get('basis')) as Basis;
  if (!Number.isInteger(entity_id) || !isMonth(month) || (basis !== 'accrual' && basis !== 'cash')) throw new HttpError(400, 'Invalid request');
  const [ent] = await sql`SELECT id FROM entities WHERE id = ${entity_id}`;
  if (!ent) throw new HttpError(400, 'Unknown account');
  const m = `${month}-01`, end = nextMonthStart(month);
  const [old] = await sql<{ id: number; files: Stored[]; total: string }[]>`SELECT id, files, total FROM revenue_imports WHERE month = ${m} AND entity_id = ${entity_id} AND basis = ${basis} AND deleted_at IS NULL`;

  let keep: number[] = [];
  try { keep = JSON.parse(String(fd.get('keep') || '[]')); } catch { /* ignore */ }
  const kept: Stored[] = old ? old.files.filter((_, i) => keep.includes(i)) : [];
  const uploads = fd.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  if (uploads.length > 20) throw new HttpError(400, 'Too many files');
  const parsed: ZohoFile[] = [];
  for (const f of uploads) {
    if (f.size > 8_000_000) throw new HttpError(400, `${f.name} is too large`);
    let z: ZohoFile;
    try { z = parseZoho(await f.arrayBuffer(), f.name); } catch (e) { throw new HttpError(400, (e as Error).message); }
    if (z.basis && z.basis !== basis) throw new HttpError(400, `${f.name} is a ${z.basis} report, but it was added under ${basis}`);
    if (z.from && z.to && (z.from < m || z.to >= end)) throw new HttpError(400, `${f.name} covers ${z.from} to ${z.to}, which is outside ${month}`);
    parsed.push(z);
  }
  const files: Stored[] = [...kept, ...parsed.map((z) => ({ name: z.name, rows: z.rows, total: z.total }))];
  if (!files.length) throw new HttpError(400, 'Add at least one file');
  const seen = new Set<string>();
  for (const f of files) { const k = `${f.name}|${f.total}`; if (seen.has(k)) throw new HttpError(400, `${f.name} is already added`); seen.add(k); }
  const total = Math.round(files.reduce((s, f) => s + f.total, 0) * 100) / 100;
  const rows = files.reduce((s, f) => s + f.rows, 0);

  let id: number;
  await sql.begin(async (tx) => {
    if (old) {
      const same = Math.round(Number(old.total) * 100) === Math.round(total * 100);
      id = old.id;
      if (same) await tx`UPDATE revenue_imports SET files = ${tx.json(files as never)}, rows_total = ${rows}, imported_by = ${user.id}, imported_at = now() WHERE id = ${old.id}`;
      else {
        await clearMirror(tx, { month: m, entity_id, basis }, user.id);
        await tx`UPDATE revenue_imports SET files = ${tx.json(files as never)}, rows_total = ${rows}, total = ${total}, split = '{}', imported_by = ${user.id}, imported_at = now() WHERE id = ${old.id}`;
      }
    } else {
      const [r] = await tx<{ id: number }[]>`INSERT INTO revenue_imports (month, entity_id, basis, files, rows_total, total, imported_by) VALUES (${m}, ${entity_id}, ${basis}, ${tx.json(files as never)}, ${rows}, ${total}, ${user.id}) RETURNING id`;
      id = r.id;
    }
  });
  await audit(user.id, old ? 'revenue_import_replaced' : 'revenue_imported', { month, entity_id, basis, total, files: files.length });
  return NextResponse.json({ ok: true, id: id!, total });
});
