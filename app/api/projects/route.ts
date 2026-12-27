import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Add a project. Admins only. Work locations are linked to it on the payroll Setup page. */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as { name?: string; notes?: string };
  const name = String(b.name ?? '').trim().slice(0, 80);
  if (!name) throw new HttpError(400, 'Project name is required');
  await sql`INSERT INTO project (name, notes) VALUES (${name}, ${String(b.notes ?? '').slice(0, 500)}) ON CONFLICT (name) DO UPDATE SET notes = EXCLUDED.notes, active = true`;
  await audit(u.id, 'project.save', { name });
  return NextResponse.json({ ok: true });
});
