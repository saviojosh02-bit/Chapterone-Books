import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';
import { PAY_BASES } from '@/lib/payentry';

export const dynamic = 'force-dynamic';

/** Save one employee's payroll configuration (their current pay agreement). Admins only. */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as { sid?: string; structure?: string; basis?: string; base?: unknown; fixed_gross?: unknown; eff?: string };
  const sid = (b.sid ?? '').trim();
  const [e] = await sql<{ name: string }[]>`SELECT name FROM fin_employee WHERE sid = ${sid}`;
  if (!e) throw new HttpError(404, 'No such employee');
  if (b.structure) { const [pp] = await sql`SELECT 1 FROM pay_policy WHERE name = ${b.structure} AND active`; if (!pp) throw new HttpError(400, 'Pick a pay policy from the list'); } else b.structure = '';
  if (b.basis && !(PAY_BASES as readonly string[]).includes(b.basis)) throw new HttpError(400, 'Pick a pay basis');
  const n = (v: unknown) => (v === '' || v == null ? null : Number(v));
  const base = n(b.base), fixed = n(b.fixed_gross);
  for (const x of [base, fixed]) if (x != null && (!Number.isFinite(x) || x < 0 || x > 1e8)) throw new HttpError(400, 'Amounts must be positive numbers');
  if (!b.eff || !/^\d{4}-\d{2}-\d{2}$/.test(b.eff)) throw new HttpError(400, 'Pick the date this agreement starts');
  const [old] = await sql<Record<string, unknown>[]>`SELECT structure, basis, base, fixed_gross, to_char(eff,'YYYY-MM-DD') AS eff FROM pay_conf WHERE sid = ${sid}`;
  await sql`INSERT INTO pay_conf (sid, structure, basis, base, fixed_gross, eff, updated_by) VALUES (${sid}, ${b.structure!}, ${b.basis ?? ''}, ${base}, ${fixed}, ${b.eff}, ${u.id})
    ON CONFLICT (sid) DO UPDATE SET structure = EXCLUDED.structure, basis = EXCLUDED.basis, base = EXCLUDED.base, fixed_gross = EXCLUDED.fixed_gross, eff = EXCLUDED.eff, updated_at = now(), updated_by = ${u.id}`;
  await audit(u.id, 'payroll.config', { sid, name: e.name, from: old ?? null, to: { structure: b.structure, basis: b.basis, base, fixed_gross: fixed, eff: b.eff }, note: `Pay agreement changed, effective ${b.eff}` });
  return NextResponse.json({ ok: true });
});
