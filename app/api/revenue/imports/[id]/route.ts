import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { checkSplit, clearMirror, mirrorSplit, type Basis } from '@/lib/revenueImports';

type Imp = { id: number; month: string; entity_id: number; basis: Basis; total: string; split: Record<string, number>; deleted_at: string | null };

/** Save the vertical split, delete a month's import (kept for recovery) or restore it. */
export const POST = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await apiUser(req, { admin: true });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Invalid request');
  const b = (await req.json()) as { action: 'split' | 'delete' | 'restore'; split?: unknown };
  const [imp] = await sql<Imp[]>`SELECT id, to_char(month,'YYYY-MM-DD') AS month, entity_id, basis, total, split, deleted_at FROM revenue_imports WHERE id = ${id}`;
  if (!imp) throw new HttpError(404, 'Import not found');
  const total = Number(imp.total);

  if (b.action === 'split') {
    if (imp.deleted_at) throw new HttpError(400, 'Restore this month before editing it');
    const split = checkSplit(b.split, total);
    await sql.begin(async (tx) => {
      await tx`UPDATE revenue_imports SET split = ${tx.json(split as never)} WHERE id = ${id}`;
      await mirrorSplit(tx, { ...imp, split }, user.id);
    });
    await audit(user.id, 'revenue_split_saved', { id, month: imp.month, entity_id: imp.entity_id, basis: imp.basis });
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'delete') {
    if (imp.deleted_at) return NextResponse.json({ ok: true });
    await sql.begin(async (tx) => {
      await tx`UPDATE revenue_imports SET deleted_at = now(), deleted_by = ${user.id} WHERE id = ${id}`;
      await clearMirror(tx, imp, user.id);
    });
    await audit(user.id, 'revenue_import_deleted', { id, month: imp.month, entity_id: imp.entity_id, basis: imp.basis, total });
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'restore') {
    if (!imp.deleted_at) return NextResponse.json({ ok: true });
    const [live] = await sql`SELECT id FROM revenue_imports WHERE month = ${imp.month} AND entity_id = ${imp.entity_id} AND basis = ${imp.basis} AND deleted_at IS NULL`;
    if (live) throw new HttpError(409, 'That month has been imported again since. Delete the new import first to restore this one.');
    await sql.begin(async (tx) => {
      await tx`UPDATE revenue_imports SET deleted_at = NULL, deleted_by = NULL WHERE id = ${id}`;
      if (Object.keys(imp.split || {}).length) await mirrorSplit(tx, imp, user.id);
    });
    await audit(user.id, 'revenue_import_restored', { id, month: imp.month });
    return NextResponse.json({ ok: true });
  }
  throw new HttpError(400, 'Unknown action');
});
