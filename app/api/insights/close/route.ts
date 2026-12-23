import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler } from '@/lib/auth';
import { getRates, invoiceOf, inrOf, verticalShares, nextMonth, openMonth, type Customer } from '@/lib/insights';
import { liveFigures, saveHistory } from '@/lib/insHistory';

/**
 * Closes the open month: freezes every student, amount, status, tick, amount invoiced and reason into the register,
 * saves the month's joining, churn and active students with it (so the two always agree),
 * moves the month's new admissions to Active, then opens the next month with ticks cleared.
 */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const month = await openMonth();
  const rates = await getRates();
  const cs = await sql<Customer[]>`SELECT * FROM ins_customers WHERE status IN ('Active','New Admission') ORDER BY cas_id`;
  const cur = await sql<{ customer_id: number; sent: boolean; skipped: boolean; sent_again: boolean; actual: string | null }[]>`SELECT customer_id, sent, skipped, sent_again, actual FROM ins_invoices WHERE month = ${month}`;
  const im = new Map(cur.map((r) => [r.customer_id, r]));
  const everyone = await sql<Customer[]>`SELECT * FROM ins_customers`;
  const fig = liveFigures(everyone, rates.map, month.slice(0, 7)); fig.active = cs.length;
  let promoted = 0;
  await sql.begin(async (tx) => {
    for (const c of cs) {
      const invoice = invoiceOf(c), rate = rates.map[c.currency] ?? 0, inr = inrOf(invoice, c.currency, rates.map);
      const r = im.get(c.id), isNew = c.status === 'New Admission';
      const raised = isNew ? !(r?.skipped ?? false) : (r?.sent ?? false);
      const actual = r?.actual == null ? null : Number(r.actual);
      const billed = raised ? (actual == null ? inr : Math.round(actual * rate)) : 0;
      const snap = { cas_id: c.cas_id, name: c.name, country: c.country, currency: c.currency, invoice, rate, inr, status: c.status, verticals: c.verticals,
        vinr: Object.fromEntries(Object.entries(verticalShares(c)).map(([v, a]) => [v, Math.round(a * rate)])),
        raised, sent_again: r?.sent_again ?? false, actual, billed, short: raised ? inr - billed : 0 };
      await tx`INSERT INTO ins_invoices (month, customer_id, sent, snap) VALUES (${month}, ${c.id}, ${raised}, ${tx.json(snap as never)})
        ON CONFLICT (month, customer_id) DO UPDATE SET snap = EXCLUDED.snap, sent = EXCLUDED.sent`;
    }
    await saveHistory(tx, month, fig, 'register close');
    await tx`UPDATE ins_months SET status = 'closed', closed_at = now(), closed_by = ${user.id} WHERE month = ${month}`;
    await tx`INSERT INTO ins_months (month) VALUES (${nextMonth(month)}) ON CONFLICT DO NOTHING`;
    const up = await tx`UPDATE ins_customers SET status = 'Active', updated_at = now() WHERE status = 'New Admission' RETURNING id`;
    promoted = up.length;
  });
  await audit(user.id, 'insights.month.close', { month, students: cs.length, promoted });
  return NextResponse.json({ ok: true, month, promoted });
});
