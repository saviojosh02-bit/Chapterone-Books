import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler } from '@/lib/auth';

/** Month end: move the ticked new admissions to Active. Nothing moves by itself. */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const b = (await req.json().catch(() => ({}))) as { ids?: number[] };
  const ids = (b.ids ?? []).filter((n) => Number.isInteger(n));
  const rows = ids.length
    ? await sql`UPDATE ins_customers SET status = 'Active', updated_at = now() WHERE status = 'New Admission' AND id = ANY(${ids}) RETURNING id`
    : [];
  await audit(user.id, 'insights.customers.promote', { count: rows.length });
  return NextResponse.json({ ok: true, moved: rows.length });
});
