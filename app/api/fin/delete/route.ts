import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

/** Deletes bank transactions, card transactions or payslips (by id), or a whole import (everything that upload added). */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const b = (await req.json()) as { kind?: string; ids?: (number | string)[]; importId?: number };
  let n = 0;
  if (b.importId != null) {
    const id = Number(b.importId);
    if (!Number.isInteger(id)) throw new HttpError(400, 'Bad import');
    await sql.begin(async (tx) => {
      n += (await tx`DELETE FROM fin_bank WHERE batch = ${id}`).count;
      n += (await tx`DELETE FROM fin_card WHERE batch = ${id}`).count;
      n += (await tx`DELETE FROM fin_payslip WHERE batch = ${id}`).count;
      await tx`DELETE FROM fin_import WHERE id = ${id}`;
    });
    await audit(user.id, 'fin_delete_import', { id, n });
  } else {
    const ids = (b.ids ?? []).slice(0, 20000);
    if (!ids.length) throw new HttpError(400, 'Nothing to delete');
    if (b.kind === 'bank') n = (await sql`DELETE FROM fin_bank WHERE id = ANY(${ids.map(Number).filter(Number.isInteger)})`).count;
    else if (b.kind === 'card') n = (await sql`DELETE FROM fin_card WHERE id = ANY(${ids.map(String)})`).count;
    else if (b.kind === 'pay') n = (await sql`DELETE FROM fin_payslip WHERE id = ANY(${ids.map(String)})`).count;
    else throw new HttpError(400, 'Unknown kind');
    await audit(user.id, 'fin_delete', { kind: b.kind, n });
  }
  return NextResponse.json({ ok: true, deleted: n });
});
