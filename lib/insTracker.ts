import { sql } from '@/lib/db';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, monthLabel, nextMonth, openMonth, type Customer } from '@/lib/insights';
import type { CloseSummary } from '@/components/ins/Close';

/** The open month as the Invoicing tracker sees it, worked out the same way the month close freezes it. */
export async function openSummary() {
  const month = await openMonth();
  const rates = await getRates();
  const cs = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers WHERE status IN ('Active','New Admission') ORDER BY cas_id`;
  const inv = await sql<{ customer_id: number; sent: boolean; skipped: boolean; sent_again: boolean; actual: string | null; note: string }[]>`SELECT customer_id, sent, skipped, sent_again, actual, note FROM ins_invoices WHERE month = ${month}`;
  const im = new Map(inv.map((i) => [i.customer_id, i]));
  const rows = cs.map((c) => {
    const i = im.get(c.id), inr = inrOf(invoiceOf(c), c.currency, rates.map), rate = rates.map[c.currency] ?? 0, isNew = c.status === 'New Admission';
    const raised = isNew ? !(i?.skipped ?? false) : (i?.sent ?? false);
    const actual = i?.actual == null ? null : Number(i.actual);
    return { isNew, inr, raised, again: i?.sent_again ?? false, note: i?.note ?? '', billed: raised ? (actual == null ? inr : Math.round(actual * rate)) : 0 };
  });
  const act = rows.filter((r) => !r.isNew), neu = rows.filter((r) => r.isNew);
  const sum = (a: typeof rows, f: (r: (typeof rows)[number]) => number) => a.reduce((s, r) => s + f(r), 0);
  const aS = act.filter((r) => r.raised), aP = act.filter((r) => !r.raised), nS = neu.filter((r) => r.raised), nP = neu.filter((r) => !r.raised), ag = neu.filter((r) => r.again);
  const shortRows = [...aS, ...nS].filter((r) => r.inr - r.billed !== 0);
  const noReason = [...aP, ...nP, ...shortRows].filter((r) => !r.note.trim()).length;
  const s: CloseSummary = { aN: act.length, aS: aS.length, aSInr: sum(aS, (r) => r.billed), aPInr: sum(aP, (r) => r.inr), nN: neu.length, nS: nS.length, nSInr: sum(nS, (r) => r.billed), nPInr: sum(nP, (r) => r.inr),
    nAgain: ag.length, nAgainInr: sum(ag, (r) => r.billed), shortN: shortRows.length, shortInr: sum(shortRows, (r) => r.inr - r.billed), noReason, nextName: monthLabel(nextMonth(month)) };
  return { month, name: monthLabel(month), sum: s, total: act.length + neu.length, raised: aS.length + nS.length };
}
