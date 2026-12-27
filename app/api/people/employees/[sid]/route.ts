import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';
import { FIELD_KEYS, STATUSES, WORK_TYPES, BUSINESS_UNITS } from '@/lib/people';

export const dynamic = 'force-dynamic';

/** Edit one employee. Admins only (apiUser blocks every change from members). */
export const PATCH = handler(async (req, ctx: { params: Promise<{ sid: string }> }) => {
  const u = await apiUser(req, { admin: true });
  const { sid } = await ctx.params;
  const body = (await req.json()) as { status?: string; work_type?: string; role?: string; bu?: string; data?: Record<string, unknown> };
  const [cur] = await sql<{ status: string; work_type: string; role: string; bu: string; data: Record<string, unknown> }[]>`SELECT status, work_type, role, bu, data FROM fin_employee WHERE sid = ${sid}`;
  if (!cur) throw new HttpError(404, 'No such employee');
  const status = body.status ?? cur.status, work_type = (body.work_type ?? cur.work_type).trim(), role = (body.role ?? cur.role).trim(), bu = (body.bu ?? cur.bu).trim();
  if (!(STATUSES as readonly string[]).includes(status)) throw new HttpError(400, 'Status must be Active or Inactive');
  if (work_type && !(WORK_TYPES as readonly string[]).includes(work_type)) throw new HttpError(400, 'Pick a work type from the list');
  if (bu && !(BUSINESS_UNITS as readonly string[]).includes(bu)) throw new HttpError(400, 'Pick a business unit from the list');
  if (status === 'Active' && !(work_type && role && bu)) throw new HttpError(400, 'Work type, role and business unit are required for an active person');
  const data = { ...cur.data };
  for (const [k, v] of Object.entries(body.data ?? {})) {
    if (!FIELD_KEYS.has(k)) continue;
    const s = typeof v === 'string' ? v.trim() : v;
    if (s === '' || s == null) delete data[k]; else data[k] = s;
  }
  await sql`UPDATE fin_employee SET status = ${status}, work_type = ${work_type}, role = ${role}, bu = ${bu}, data = ${sql.json(data as never)}, updated_at = now(), updated_by = ${u.id} WHERE sid = ${sid}`;
  await audit(u.id, 'employee.update', { sid, status, work_type, role, bu });
  return NextResponse.json({ ok: true });
});
