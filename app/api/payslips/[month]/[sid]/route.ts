import { apiUser, handler, HttpError } from '@/lib/auth';
import { MONTH_RE } from '@/lib/paycalc';
import { hasSlip, slipFor, slipRows } from '@/lib/payslipDb';

/** One person's payslip as a PDF. Admin only; only approved entries. ?view=1 opens it in the browser instead of downloading. */
export const GET = handler(async (req, ctx: { params: Promise<{ month: string; sid: string }> }) => {
  await apiUser(req, { admin: true });
  const { month, sid } = await ctx.params;
  if (!MONTH_RE.test(month)) throw new HttpError(400, 'Invalid month');
  const [row] = await slipRows(month, sid);
  if (!row) throw new HttpError(404, 'No payroll entry for this person in that month');
  if (!hasSlip(row)) throw new HttpError(409, 'The payroll entry is not approved yet, so there is no payslip');
  const f = await slipFor(row, month);
  const view = new URL(req.url).searchParams.get('view') === '1';
  return new Response(Buffer.from(f.data), { headers: { 'content-type': 'application/pdf', 'content-disposition': `${view ? 'inline' : 'attachment'}; filename="${f.name}"`, 'cache-control': 'private, no-store' } });
});
