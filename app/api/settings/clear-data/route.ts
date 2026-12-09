import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

/** Admin only: deletes every entered or imported figure. Keeps logins, entities, verticals,
 *  departments, categories, bank accounts and cards, so the workspace can start fresh. */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const { confirm } = (await req.json()) as { confirm?: string };
  if (confirm !== 'DELETE') throw new HttpError(400, 'Type DELETE to confirm');
  const counts: Record<string, number> = {};
  await sql.begin(async (tx) => {
    for (const t of ['fin_bank_map', 'fin_card', 'fin_payslip', 'fin_bank', 'allocations', 'accrual_payments', 'card_settlements', 'bank_transactions', 'card_transactions',
      'statement_imports', 'accrued_expenses', 'revenue_entries'] as const) {
      const r = await tx`DELETE FROM ${tx(t)}`;
      counts[t] = r.count;
    }
  });
  await audit(user.id, 'data_cleared', counts);
  return NextResponse.json({ ok: true, counts });
});
