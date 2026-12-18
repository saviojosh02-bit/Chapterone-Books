import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

/** Removes everything uploaded for one month (payments, refunds and settlements). The Mar 2025 to Mar 2026 history cannot be removed. */
export const DELETE = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const b = (await req.json().catch(() => ({}))) as { month?: string };
  if (!b.month || !/^\d{4}-\d{2}$/.test(b.month)) throw new HttpError(400, 'Choose a month');
  const m = `${b.month}-01`;
  const [h] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM rz_history WHERE month = ${m}`;
  if (h.n) throw new HttpError(400, 'That month is part of the Razorpay history and cannot be deleted');
  const out = await sql.begin(async (tx) => {
    const p = await tx`DELETE FROM rz_payments WHERE month = ${m} RETURNING 1`;
    const s = await tx`DELETE FROM rz_settlements WHERE month = ${m} RETURNING 1`;
    return { payments: p.length, settlements: s.length };
  });
  await audit(user.id, 'razorpay_month_deleted', { month: b.month, ...out });
  return NextResponse.json({ ok: true, ...out });
});
