import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler } from '@/lib/auth';
import { getRates, invoiceOf, inrOf, verticalShares, nextMonth, openMonth, type Customer } from '@/lib/insights';

/** Closes the open month: freezes every student, amount, status, tick and note, then opens the next month with ticks cleared. */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const month = await openMonth();
  const rates = await getRates();
  const cs = await sql<Customer[]>`SELECT * FROM ins_customers WHERE status IN ('Active','New Admission') ORDER BY cas_id`;
  await sql.begin(async (tx) => {
    for (const c of cs) {
      const invoice = invoiceOf(c), rate = rates.map[c.currency] ?? 0;
      const snap = { cas_id: c.cas_id, name: c.name, country: c.country, currency: c.currency, invoice, rate, inr: inrOf(invoice, c.currency, rates.map), status: c.status, verticals: c.verticals, vinr: Object.fromEntries(Object.entries(verticalShares(c)).map(([v, a]) => [v, Math.round(a * rate)])) };
      await tx`INSERT INTO ins_invoices (month, customer_id, snap) VALUES (${month}, ${c.id}, ${tx.json(snap as never)})
        ON CONFLICT (month, customer_id) DO UPDATE SET snap = EXCLUDED.snap`;
    }
    await tx`UPDATE ins_months SET status = 'closed', closed_at = now(), closed_by = ${user.id} WHERE month = ${month}`;
    await tx`INSERT INTO ins_months (month) VALUES (${nextMonth(month)}) ON CONFLICT DO NOTHING`;
  });
  await audit(user.id, 'insights.month.close', { month, students: cs.length });
  return NextResponse.json({ ok: true, month });
});
