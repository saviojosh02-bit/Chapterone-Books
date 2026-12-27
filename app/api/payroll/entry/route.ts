import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';
import { BLANK_IN, ENTRY_STATUSES, PAY_STATUSES, r2, type EntryRow, type Inputs } from '@/lib/payentry';
import { buildMonth, loadConfs, loadEmp, loadPolicies, loadRules, write } from '@/lib/payentryDb';
import { MONTH_RE } from '@/lib/paycalc';

export const dynamic = 'force-dynamic';
const MONEY = ['bonus_extra', 'other_ded', 'salary_hold', 'release', 'fnf', 'adjust'] as const;
const EDIT_DRAFT = [...MONEY, 'notes', 'actual_pay_date'] as const;
const EDIT_APPROVED = ['notes', 'actual_pay_date', 'adjust', 'adjust_note'] as const;

/**
 * Change one payroll entry row. Admins only.
 * Draft rows take every input and are re-derived from the current rule and agreement.
 * Approved rows are frozen: only payment status, pay date, notes and an adjustment can change, so a late payment never alters what was approved.
 */
export const PATCH = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as { month?: string; sid?: string; in?: Record<string, unknown>; status?: string; pay_status?: string };
  if (!b.month || !MONTH_RE.test(b.month) || !b.sid) throw new HttpError(400, 'Month and person are required');
  const [cur] = await sql<EntryRow[]>`SELECT month, sid, status, pay_status, data FROM pay_entry WHERE month = ${b.month} AND sid = ${b.sid}`;
  if (!cur) throw new HttpError(404, 'No such payroll entry');
  let status = b.status ?? cur.status, pay = b.pay_status ?? cur.pay_status;
  if (!(ENTRY_STATUSES as readonly string[]).includes(status)) throw new HttpError(400, 'Bad approval status');
  if (!(PAY_STATUSES as readonly string[]).includes(pay)) throw new HttpError(400, 'Bad payment status');
  if (status === 'Draft' && cur.status === 'Approved' && cur.pay_status === 'Paid') throw new HttpError(409, 'This entry is already paid. Record a correction as an adjustment instead of reopening it.');
  if (status === 'Draft' && pay === 'Paid') throw new HttpError(409, 'A draft cannot be marked paid. Approve it first.');
  const inp: Inputs = { ...BLANK_IN, ...cur.data.in };
  const allowed: readonly string[] = cur.status === 'Approved' && status === 'Approved' ? EDIT_APPROVED : EDIT_DRAFT;
  for (const [k, v] of Object.entries(b.in ?? {})) {
    if (!allowed.includes(k)) throw new HttpError(409, cur.status === 'Approved' ? 'This entry is approved, so that field is locked. Reopen it, or use an adjustment.' : 'That field cannot be edited');
    if ((MONEY as readonly string[]).includes(k)) { const x = Number(v); if (!Number.isFinite(x) || Math.abs(x) > 1e8) throw new HttpError(400, `${k} must be a number`); (inp as never as Record<string, unknown>)[k] = x; }
    else if (k === 'actual_pay_date') { const s = String(v ?? ''); if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new HttpError(400, 'Bad date'); inp.actual_pay_date = s; }
    else (inp as never as Record<string, unknown>)[k] = String(v ?? '').slice(0, 300);
  }
  if (pay === 'Paid' && !inp.actual_pay_date) inp.actual_pay_date = new Date().toISOString().slice(0, 10);
  const emp = await loadEmp(b.sid); if (!emp) throw new HttpError(404, 'No such employee');
  if (cur.status === 'Approved' && status === 'Approved') {
    // Frozen row: keep the approved numbers, only move the adjustment through to net payable.
    const snap = { ...cur.data.snap }; const d = r2(Number(inp.adjust) - Number(snap.adjust)); snap.adjust = Number(inp.adjust); snap.net = r2(snap.net + d);
    await sql`UPDATE pay_entry SET pay_status = ${pay}, data = ${sql.json({ in: inp, snap } as never)}, updated_at = now(), updated_by = ${u.id} WHERE month = ${b.month} AND sid = ${b.sid}`;
    if (d) await audit(u.id, 'payroll.entry.adjust', { month: b.month, sid: b.sid, name: emp.name, change: d, note: inp.adjust_note, after: 'approved' });
    if (pay !== cur.pay_status) await audit(u.id, 'payroll.entry.pay', { month: b.month, sid: b.sid, name: emp.name, from: cur.pay_status, to: pay, date: inp.actual_pay_date });
    return NextResponse.json({ ok: true, snap, pay_status: pay });
  }
  const snap = await write(b.month, b.sid, emp, inp, await loadRules(), await loadConfs(), await loadPolicies(), u.id, status, pay);
  if (status !== cur.status) await audit(u.id, status === 'Approved' ? 'payroll.entry.approve' : 'payroll.entry.reopen', { month: b.month, sid: b.sid, name: emp.name, net: snap.net });
  return NextResponse.json({ ok: true, snap, status, pay_status: pay });
});

/** Month actions: build (create missing entries from approved calculation rows), approve-all (every Draft). */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const { action, month } = (await req.json()) as { action?: string; month?: string };
  if (!month || !MONTH_RE.test(month)) throw new HttpError(400, 'Pick a month');
  if (action === 'build') { const n = await buildMonth(month, u.id); await audit(u.id, 'payroll.entry.build', { month, created: n }); return NextResponse.json({ ok: true, created: n }); }
  if (action === 'approve-all') {
    const r = await sql`UPDATE pay_entry SET status = 'Approved', updated_at = now(), updated_by = ${u.id} WHERE month = ${month} AND status = 'Draft'`;
    await audit(u.id, 'payroll.entry.approve-all', { month, rows: r.count });
    return NextResponse.json({ ok: true, rows: r.count });
  }
  throw new HttpError(400, 'Unknown action');
});
