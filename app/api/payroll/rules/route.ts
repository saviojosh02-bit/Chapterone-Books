import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';

export const dynamic = 'force-dynamic';
const NUMS = ['base_pay', 'hra', 'sa', 'na', 'tds_pct', 'ret_pct', 'epf', 'erpf', 'pt', 'lwf'] as const;

/** Add or change a payroll rule (one per role). Admins only. Months already approved keep the numbers they were approved with. */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as Record<string, unknown>;
  const designation = String(b.designation ?? '').trim().slice(0, 80);
  if (!designation) throw new HttpError(400, 'Role name is required');
  const v: Record<string, number | null> = {};
  for (const k of NUMS) {
    const raw = b[k]; const x = raw === '' || raw == null ? (k === 'base_pay' ? null : 0) : Number(raw);
    if (x != null && (!Number.isFinite(x) || x < 0 || x > 1e8)) throw new HttpError(400, `${k} must be a positive number`);
    v[k] = x;
  }
  for (const k of ['hra', 'sa', 'na', 'tds_pct', 'ret_pct'] as const) if ((v[k] ?? 0) > 1) throw new HttpError(400, 'Percentages are entered as fractions, for example 0.15 for 15%');
  const t = (k: string) => String(b[k] ?? '').trim().slice(0, 200);
  if (t('policy')) { const [pp] = await sql`SELECT 1 FROM pay_policy WHERE name = ${t('policy')}`; if (!pp) throw new HttpError(400, 'Pick a pay policy from the list'); }
  const [old] = await sql<Record<string, unknown>[]>`SELECT * FROM pay_rule WHERE designation = ${designation}`;
  await sql`INSERT INTO pay_rule (designation, policy, code, guidance, basis, base_pay, hra, sa, na, tds_app, tds_pct, tds_basis, ret_app, ret_pct, ret_basis, epf, erpf, pt, lwf, source, notes)
    VALUES (${designation}, ${t('policy')}, ${t('code')}, ${t('guidance')}, ${t('basis')}, ${v.base_pay}, ${v.hra}, ${v.sa}, ${v.na}, ${!!b.tds_app}, ${v.tds_pct}, ${t('tds_basis')}, ${!!b.ret_app}, ${v.ret_pct}, ${t('ret_basis')}, ${v.epf}, ${v.erpf}, ${v.pt}, ${v.lwf}, ${t('source')}, ${t('notes')})
    ON CONFLICT (designation) DO UPDATE SET policy = EXCLUDED.policy, code = EXCLUDED.code, guidance = EXCLUDED.guidance, basis = EXCLUDED.basis, base_pay = EXCLUDED.base_pay, hra = EXCLUDED.hra, sa = EXCLUDED.sa, na = EXCLUDED.na,
      tds_app = EXCLUDED.tds_app, tds_pct = EXCLUDED.tds_pct, tds_basis = EXCLUDED.tds_basis, ret_app = EXCLUDED.ret_app, ret_pct = EXCLUDED.ret_pct, ret_basis = EXCLUDED.ret_basis,
      epf = EXCLUDED.epf, erpf = EXCLUDED.erpf, pt = EXCLUDED.pt, lwf = EXCLUDED.lwf, source = EXCLUDED.source, notes = EXCLUDED.notes`;
  await audit(u.id, 'payroll.rule', { designation, from: old ?? null, note: old ? 'Rule changed. Draft entries pick it up; approved entries keep their numbers.' : 'Rule added' });
  return NextResponse.json({ ok: true });
});

export const DELETE = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const { designation } = (await req.json()) as { designation?: string };
  if (!designation) throw new HttpError(400, 'Pick a rule');
  await sql`DELETE FROM pay_rule WHERE designation = ${designation}`;
  await audit(u.id, 'payroll.rule.delete', { designation });
  return NextResponse.json({ ok: true });
});
