import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';
import { BLANK, CALC_STATUSES, GROUPS, MONTH_RE, PAID, monthName, type RowData } from '@/lib/paycalc';
import { allRates, requireOpen, withCalc } from '@/lib/paycalcDb';
import { syncEntry } from '@/lib/payentryDb';

export const dynamic = 'force-dynamic';
const NUM = ['rate', 'hours', 'batch', 'demo', 'half', 'other', 'base', 'gross', 'bonus', 'ctc'] as const;
const TXT = ['subject', 'remarks', 'role'] as const;

function key(b: { month?: string; sid?: string; grp?: string }) {
  if (!b.month || !MONTH_RE.test(b.month) || !b.sid || !b.grp || !(GROUPS as readonly string[]).includes(b.grp)) throw new HttpError(400, 'Month, person and vertical are required');
  return { month: b.month, sid: b.sid, grp: b.grp };
}

/** Save the typed inputs of one row. The server re-derives every total, so the stored numbers always follow the formulas. Admins only. */
export const PATCH = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as { month?: string; sid?: string; grp?: string; data?: Record<string, unknown>; status?: string; paid?: string };
  const { month, sid, grp } = key(b);
  await requireOpen(month);
  const [cur] = await sql<{ data: RowData; status: string; paid: string }[]>`SELECT data, status, paid FROM pay_calc WHERE month = ${month} AND sid = ${sid} AND grp = ${grp}`;
  if (!cur) throw new HttpError(404, 'No such row');
  const d: RowData = { ...BLANK, ...cur.data };
  const reopening = b.status && b.status !== 'Approved';
  if (cur.status === 'Approved' && b.data && Object.keys(b.data).length && !reopening) throw new HttpError(409, 'This row is approved. Press Edit to reopen it first.');
  const oldRole = d.role, oldRate = Number(d.rate) || 0;
  for (const [k, v] of Object.entries(b.data ?? {})) {
    if ((NUM as readonly string[]).includes(k)) { const x = Number(v); if (!Number.isFinite(x) || x < -1e9 || x > 1e9) throw new HttpError(400, `${k} must be a number`); (d as never as Record<string, unknown>)[k] = x; }
    else if ((TXT as readonly string[]).includes(k)) (d as never as Record<string, unknown>)[k] = String(v ?? '').slice(0, 500);
    else if (k === 'alloc') {
      if (!Array.isArray(v)) throw new HttpError(400, 'Work allocation must be a list');
      d.alloc = (v as { loc?: unknown; amt?: unknown }[]).map((a) => ({ loc: String(a.loc ?? '').trim().slice(0, 80), amt: Number(a.amt) || 0 })).filter((a) => a.amt !== 0 || a.loc);
    }
  }
  const status = b.status ?? cur.status, paid = b.paid ?? cur.paid;
  if (cur.status === 'Approved' && status !== 'Approved') {
    const [en] = await sql<{ status: string }[]>`SELECT status FROM pay_entry WHERE month = ${month} AND sid = ${sid}`;
    if (en?.status === 'Approved') throw new HttpError(409, "This person's payroll entry is already approved. Reopen it in Monthly payroll entry first.");
  }
  if (!(CALC_STATUSES as readonly string[]).includes(status)) throw new HttpError(400, 'Pick a status from the list');
  if (!(PAID as readonly string[]).includes(paid)) throw new HttpError(400, 'Bad paid status');
  const rates = await allRates();
  const out = withCalc(d, grp, month, rates);
  for (const a of out.alloc) if (a.loc) await sql`INSERT INTO pay_loc (loc) VALUES (${a.loc}) ON CONFLICT DO NOTHING`;
  if (!out.role.trim()) throw new HttpError(400, 'Role cannot be empty');
  await sql`UPDATE pay_calc SET data = ${sql.json(out as never)}, status = ${status}, paid = ${paid}, updated_at = now(), updated_by = ${u.id} WHERE month = ${month} AND sid = ${sid} AND grp = ${grp}`;
  // Write role and rate changes back to the employee database, with an audit entry saying from which payroll they apply.
  const notes: string[] = [];
  const [emp] = await sql<{ name: string; bu: string; role: string; data: Record<string, unknown> }[]>`SELECT name, bu, role, data FROM fin_employee WHERE sid = ${sid}`;
  if (emp && b.data && 'role' in b.data && out.role.trim() !== oldRole && out.role.trim() !== emp.role) {
    await sql`UPDATE fin_employee SET role = ${out.role.trim()}, updated_at = now(), updated_by = ${u.id} WHERE sid = ${sid}`;
    await audit(u.id, 'employee.role', { sid, name: emp.name, from: emp.role, to: out.role.trim(), effective: month, note: `Role changed from ${monthName(month)} payroll onwards` });
    notes.push(`Role saved to the employee database from ${monthName(month)} onwards`);
  }
  if (emp && b.data && 'rate' in b.data && out.rate > 0 && out.rate !== oldRate) {
    if (emp.bu.includes('+')) notes.push('Rate changed for this vertical only. This person works in two verticals, so the employee database rate was left as it is.');
    else if (Number(emp.data.rate) !== out.rate) {
      const hist = Array.isArray(emp.data.rate_history) ? (emp.data.rate_history as { effective: string }[]).filter((h) => h.effective !== month) : [];
      hist.push({ effective: month, from: Number(emp.data.rate) || 0, to: out.rate, at: new Date().toISOString(), by: u.id } as never);
      await sql`UPDATE fin_employee SET data = ${sql.json({ ...emp.data, rate: String(out.rate), rate_history: hist } as never)}, updated_at = now(), updated_by = ${u.id} WHERE sid = ${sid}`;
      await audit(u.id, 'employee.rate', { sid, name: emp.name, from: Number(emp.data.rate) || 0, to: out.rate, effective: month, note: `Rate changed from ${monthName(month)} payroll onwards` });
      notes.push(`Rate saved to the employee database from ${monthName(month)} onwards`);
    }
  }
  // Approving (or un-approving) a calculation row creates, refreshes or removes this person's draft payroll entry.
  if (status === 'Approved' || cur.status === 'Approved') { const n = await syncEntry(month, sid, u.id); if (n) notes.push(n); else if (status === 'Approved' && cur.status !== 'Approved') notes.push('Payroll entry created in Monthly payroll entry'); }
  return NextResponse.json({ ok: true, calc: out.calc, status, paid, notes });
});

/** Add a person (active employee) to a working month under a vertical. */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const { month, sid, grp } = key((await req.json()) as never);
  await requireOpen(month);
  const [e] = await sql<{ name: string; status: string; work_type: string; role: string; data: Record<string, unknown> }[]>`SELECT name, status, work_type, role, data FROM fin_employee WHERE sid = ${sid}`;
  if (!e) throw new HttpError(404, 'No such employee');
  const rate = Number(e.data.rate);
  const d = withCalc({ ...BLANK, name: e.name, wt: e.work_type, role: e.role, bu: grp, subject: String(e.data.subject ?? ''), rate: Number.isFinite(rate) ? rate : 0 }, grp, month, await allRates());
  const r = await sql`INSERT INTO pay_calc (month, sid, grp, status, data, updated_by) VALUES (${month}, ${sid}, ${grp}, 'Draft', ${sql.json(d as never)}, ${u.id}) ON CONFLICT DO NOTHING`;
  if (!r.count) throw new HttpError(409, 'Already in this month');
  await audit(u.id, 'paycalc.add', { month, sid, grp });
  return NextResponse.json({ ok: true });
});

export const DELETE = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const { month, sid, grp } = key((await req.json()) as never);
  await requireOpen(month);
  await sql`DELETE FROM pay_calc WHERE month = ${month} AND sid = ${sid} AND grp = ${grp}`;
  await audit(u.id, 'paycalc.remove', { month, sid, grp });
  return NextResponse.json({ ok: true });
});
