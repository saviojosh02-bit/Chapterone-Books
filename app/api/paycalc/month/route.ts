import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';
import { MONTH_RE } from '@/lib/paycalc';
import { monthState, startMonth } from '@/lib/paycalcDb';
import { syncEntry } from '@/lib/payentryDb';

export const dynamic = 'force-dynamic';

/** Month actions, admins only: start (carry the roster forward), approve every draft, close (freeze into history), reopen. Nothing here pays or emails anyone. */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const { action, month } = (await req.json()) as { action?: string; month?: string };
  if (!month || !MONTH_RE.test(month)) throw new HttpError(400, 'Pick a month');
  if (action === 'start') {
    const n = await startMonth(month, u.id);
    await audit(u.id, 'paycalc.start', { month, rows: n });
    return NextResponse.json({ ok: true, rows: n });
  }
  const st = await monthState(month);
  if (!st) throw new HttpError(404, 'That month has not been started');
  if (action === 'approve-drafts') {
    if (st !== 'Open') throw new HttpError(409, 'Month is closed');
    const r = await sql`UPDATE pay_calc SET status = 'Approved', updated_at = now(), updated_by = ${u.id} WHERE month = ${month} AND status = 'Draft' RETURNING sid`;
    const made = new Set(r.map((x) => x.sid as string));
    for (const sid of made) await syncEntry(month, sid, u.id);
    await audit(u.id, 'paycalc.approve-drafts', { month, rows: r.count, entries: made.size });
    return NextResponse.json({ ok: true, rows: r.count });
  }
  if (action === 'close') {
    if (st !== 'Open') throw new HttpError(409, 'Month is already closed');
    const [c] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM pay_calc WHERE month = ${month} AND status = 'Draft'`;
    if (c.n) throw new HttpError(409, `${c.n} row${c.n === 1 ? ' is' : 's are'} still in Draft. Approve, hold or decline them before closing.`);
    await sql`UPDATE pay_month SET state = 'Closed', closed_at = now(), closed_by = ${u.id} WHERE month = ${month}`;
    await audit(u.id, 'paycalc.close', { month });
    return NextResponse.json({ ok: true });
  }
  if (action === 'reopen') {
    if (st !== 'Closed') throw new HttpError(409, 'Month is already open');
    const [o] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM pay_month WHERE state = 'Open'`;
    if (o.n) throw new HttpError(409, 'Another month is open. Close it first.');
    await sql`UPDATE pay_month SET state = 'Open', closed_at = NULL, closed_by = NULL WHERE month = ${month}`;
    await audit(u.id, 'paycalc.reopen', { month });
    return NextResponse.json({ ok: true });
  }
  if (action === 'delete') {
    // Permanent. The audit entry keeps the month, row count and approved totals so there is a record of what was removed.
    const [t] = await sql<{ n: number; ctc: string | null; gross: string | null }[]>`SELECT count(*)::int AS n, sum((data->'calc'->>'ctc')::numeric)::text AS ctc, sum((data->'calc'->>'gross')::numeric)::text AS gross FROM pay_calc WHERE month = ${month} AND status = 'Approved'`;
    const n = await sql.begin(async (tx) => {
      const r = await tx`DELETE FROM pay_calc WHERE month = ${month}`;
      await tx`DELETE FROM pay_month WHERE month = ${month}`;
      return r.count;
    });
    await audit(u.id, 'paycalc.delete', { month, state: st, rows: n, approvedRows: t.n, approvedCtc: t.ctc, approvedGross: t.gross });
    return NextResponse.json({ ok: true, rows: n });
  }
  throw new HttpError(400, 'Unknown action');
});
