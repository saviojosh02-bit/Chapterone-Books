import { sql } from '@/lib/db';
import type { Snap } from '@/lib/payentry';
import { payslipPdf, slipFileName, type SlipPerson } from '@/lib/payslip/pdf';

export type SlipRow = { sid: string; status: string; pay_status: string; snap: Snap; actualPayDate: string; person: SlipPerson };

/** Payroll entries for a month with the person details a payslip needs. Bank account numbers are read here, so callers must be admin-only. */
export async function slipRows(month: string, sid?: string): Promise<SlipRow[]> {
  const r = await sql<{ sid: string; status: string; pay_status: string; data: { in: { actual_pay_date?: string }; snap: Snap }; name: string; work_type: string; role: string; doj: string | null; acct: string | null }[]>`
    SELECT e.sid, e.status, e.pay_status, e.data, p.name, p.work_type, p.role, p.data->>'enrolment' AS doj, p.data->>'account' AS acct
    FROM pay_entry e JOIN fin_employee p ON p.sid = e.sid
    WHERE e.month = ${month} ${sid ? sql`AND e.sid = ${sid}` : sql``} ORDER BY e.sid`;
  return r.map((x) => ({ sid: x.sid, status: x.status, pay_status: x.pay_status, snap: x.data.snap, actualPayDate: x.data.in?.actual_pay_date ?? '',
    person: { sid: x.sid, name: x.name, work_type: x.work_type, role: x.role, doj: x.doj ?? '', account: x.acct ?? '' } }));
}
/** Only approved entries with something to pay get a payslip. */
export const hasSlip = (r: SlipRow) => r.status === 'Approved' && (r.snap.final !== 0 || r.snap.net !== 0);

export async function slipFor(r: SlipRow, month: string) {
  return { name: slipFileName(r.person.name, month), data: await payslipPdf(r.person, { snap: r.snap, actualPayDate: r.actualPayDate }, month) };
}
