import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Everything the Banking · Expenses · Payroll workspace needs, in one response. */
export const GET = handler(async (req) => {
  await apiUser(req);
  const [bank, maps, card, pay, bus, depts, cats, notes] = await Promise.all([
    sql`SELECT id, to_char(d,'YYYY-MM-DD') AS d, p, t, ref, wd, dep, bal FROM fin_bank ORDER BY d, id`,
    sql`SELECT bank_id, data FROM fin_bank_map`,
    sql`SELECT id, to_char(d,'YYYY-MM-DD') AS d, p, dr, cr, grp, paid, data FROM fin_card ORDER BY d, id`,
    sql`SELECT id, fy, m, sid, name, bank, data FROM fin_payslip ORDER BY m, sid, id`,
    sql`SELECT name FROM business_units WHERE active ORDER BY sort, id`.catch(() => []),
    sql`SELECT name FROM departments WHERE active ORDER BY sort, id`.catch(() => []),
    sql`SELECT name FROM expense_categories WHERE active ORDER BY sort, id`.catch(() => []),
    sql`SELECT page, body FROM fin_note`.catch(() => []),
  ]);
  return NextResponse.json({ bank, maps, card, pay, lists: { bus: bus.map((r) => r.name), depts: depts.map((r) => r.name), cats: cats.map((r) => r.name) }, notes: Object.fromEntries(notes.map((r) => [r.page, r.body])) }, { headers: { 'Cache-Control': 'no-store' } });
});
