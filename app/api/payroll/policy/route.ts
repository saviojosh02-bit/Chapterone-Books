import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';
import { STRUCTURES } from '@/lib/payentry';

export const dynamic = 'force-dynamic';

/** Add or change a pay policy (a handbook pay structure). Admins only. Draft payroll entries pick the change up; approved entries keep their numbers. */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as { name?: string; structure?: string; hra?: unknown; sa?: unknown; na?: unknown; notes?: string; active?: boolean };
  const name = String(b.name ?? '').trim().slice(0, 80);
  if (!name) throw new HttpError(400, 'Policy name is required');
  if (!(STRUCTURES as readonly string[]).includes(b.structure ?? '')) throw new HttpError(400, 'Pick how this policy calculates pay');
  const pct = (v: unknown) => { if (v === '' || v == null) return null; const x = Number(v); if (!Number.isFinite(x) || x < 0 || x > 1) throw new HttpError(400, 'Percentages are entered as fractions, for example 0.15 for 15%'); return x; };
  const hra = pct(b.hra), sa = pct(b.sa), na = pct(b.na), notes = String(b.notes ?? '').slice(0, 500), active = b.active !== false;
  const [old] = await sql<Record<string, unknown>[]>`SELECT name, structure, hra, sa, na, notes, active FROM pay_policy WHERE name = ${name}`;
  await sql`INSERT INTO pay_policy (name, structure, hra, sa, na, notes, active) VALUES (${name}, ${b.structure!}, ${hra}, ${sa}, ${na}, ${notes}, ${active})
    ON CONFLICT (name) DO UPDATE SET structure = EXCLUDED.structure, hra = EXCLUDED.hra, sa = EXCLUDED.sa, na = EXCLUDED.na, notes = EXCLUDED.notes, active = EXCLUDED.active`;
  await audit(u.id, 'payroll.policy', { name, from: old ?? null, to: { structure: b.structure, hra, sa, na, active }, note: old ? 'Pay policy changed' : 'Pay policy added' });
  return NextResponse.json({ ok: true });
});

export const DELETE = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const { name } = (await req.json()) as { name?: string };
  if (!name) throw new HttpError(400, 'Pick a policy');
  const [use] = await sql<{ n: number }[]>`SELECT (SELECT count(*) FROM pay_rule WHERE policy = ${name}) + (SELECT count(*) FROM pay_conf WHERE structure = ${name}) AS n`;
  if (Number(use.n)) throw new HttpError(409, 'This policy is still used by roles or people. Move them to another policy first, or switch it off instead.');
  await sql`DELETE FROM pay_policy WHERE name = ${name}`;
  await audit(u.id, 'payroll.policy.delete', { name });
  return NextResponse.json({ ok: true });
});
