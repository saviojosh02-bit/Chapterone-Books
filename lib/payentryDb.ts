import { sql } from '@/lib/db';
import { BLANK_IN, deriveEntry, type Conf, type Emp, type EntryRow, type Inputs, type Policy, type Rule, resolvePay } from '@/lib/payentry';

export async function loadRules(): Promise<Rule[]> {
  const r = await sql<Record<string, unknown>[]>`SELECT * FROM pay_rule ORDER BY sort`;
  return r.map((x) => ({ ...x, base_pay: x.base_pay == null ? null : Number(x.base_pay), hra: Number(x.hra), sa: Number(x.sa), na: Number(x.na), tds_pct: Number(x.tds_pct), ret_pct: Number(x.ret_pct),
    epf: Number(x.epf), erpf: Number(x.erpf), pt: Number(x.pt), lwf: Number(x.lwf) })) as unknown as Rule[];
}
export async function loadPolicies(): Promise<Policy[]> {
  const r = await sql<Record<string, unknown>[]>`SELECT * FROM pay_policy ORDER BY sort`;
  return r.map((x) => ({ name: String(x.name), structure: String(x.structure), hra: x.hra == null ? null : Number(x.hra), sa: x.sa == null ? null : Number(x.sa), na: x.na == null ? null : Number(x.na), notes: String(x.notes ?? ''), active: !!x.active }));
}
export async function loadConfs(): Promise<Map<string, Conf>> {
  const r = await sql<{ sid: string; structure: string; basis: string; base: string | null; fixed_gross: string | null; eff: string }[]>`SELECT sid, structure, basis, base, fixed_gross, to_char(eff,'YYYY-MM-DD') AS eff FROM pay_conf`;
  return new Map(r.map((c) => [c.sid, { sid: c.sid, structure: c.structure, basis: c.basis, base: c.base == null ? null : Number(c.base), fixed_gross: c.fixed_gross == null ? null : Number(c.fixed_gross), eff: c.eff }]));
}
export async function loadEmp(sid: string): Promise<Emp | undefined> {
  const [e] = await sql<Emp[]>`SELECT sid, name, status, work_type, role, bu FROM fin_employee WHERE sid = ${sid}`;
  return e;
}

/**
 * Bring one person's payroll entry for a month in line with their approved calculation rows.
 * Draft entries follow the calculation. Approved entries are never touched: they are frozen until reopened.
 * Returns a note when something could not be pushed.
 */
export async function syncEntry(month: string, sid: string, userId: number | null): Promise<string | null> {
  const calc = await sql<{ g: string; t: string }[]>`SELECT coalesce(sum((data->'calc'->>'total')::numeric),0)::text AS t, count(*)::text AS g FROM pay_calc WHERE month = ${month} AND sid = ${sid} AND status = 'Approved'`;
  const n = Number(calc[0].g), total = Number(calc[0].t);
  const [cur] = await sql<EntryRow[]>`SELECT month, sid, status, pay_status, data FROM pay_entry WHERE month = ${month} AND sid = ${sid}`;
  if (!n) { if (cur && cur.status === 'Draft' && cur.pay_status === 'Pending') await sql`DELETE FROM pay_entry WHERE month = ${month} AND sid = ${sid}`; return null; }
  if (cur && cur.status === 'Approved') return 'The payroll entry for this person is already approved, so it was not changed. Reopen it in Monthly payroll entry to take in the new calculation total.';
  const emp = await loadEmp(sid); if (!emp) return null;
  const [rules, confs, pols] = [await loadRules(), await loadConfs(), await loadPolicies()];
  const inp: Inputs = { ...BLANK_IN, ...(cur?.data.in ?? {}), manual: total };
  await write(month, sid, emp, inp, rules, confs, pols, userId, cur?.status ?? 'Draft', cur?.pay_status ?? 'Pending');
  return null;
}

export async function write(month: string, sid: string, emp: Emp, inp: Inputs, rules: Rule[], confs: Map<string, Conf>, pols: Policy[], userId: number | null, status: string, payStatus: string) {
  const rule = rules.find((r) => r.designation.toLowerCase() === (emp.role === 'Sales Executive' ? 'sales' : emp.role.trim().toLowerCase()));
  const rp = resolvePay(confs.get(sid), rule, pols);
  const snap = deriveEntry(emp, month, rp.conf, rp.rule, inp);
  await sql`INSERT INTO pay_entry (month, sid, status, pay_status, data, updated_by) VALUES (${month}, ${sid}, ${status}, ${payStatus}, ${sql.json({ in: inp, snap } as never)}, ${userId})
    ON CONFLICT (month, sid) DO UPDATE SET status = ${status}, pay_status = ${payStatus}, data = ${sql.json({ in: inp, snap } as never)}, updated_at = now(), updated_by = ${userId}`;
  return snap;
}

/** Create entries for every person with an approved calculation row in the month who has none yet. Existing entries are left alone. */
export async function buildMonth(month: string, userId: number | null) {
  const sids = await sql<{ sid: string }[]>`SELECT DISTINCT sid FROM pay_calc WHERE month = ${month} AND status = 'Approved' AND sid NOT LIKE 'GRP:%' AND sid NOT IN (SELECT sid FROM pay_entry WHERE month = ${month})`;
  for (const s of sids) await syncEntry(month, s.sid, userId);
  return sids.length;
}
