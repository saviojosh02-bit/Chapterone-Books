import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { MONTH_RE } from '@/lib/paycalc';
import { hasSlip, slipFor, slipRows } from '@/lib/payslipDb';
import { zipStore } from '@/lib/payslip/zip';
import { monthLong } from '@/lib/payslip/pdf';

export const maxDuration = 60;

/** Every approved payslip of a month in one ZIP (employees and contractors). Admin only. */
export const GET = handler(async (req, ctx: { params: Promise<{ month: string }> }) => {
  const u = await apiUser(req, { admin: true });
  const { month } = await ctx.params;
  if (!MONTH_RE.test(month)) throw new HttpError(400, 'Invalid month');
  const rows = (await slipRows(month)).filter(hasSlip);
  if (!rows.length) throw new HttpError(404, 'No approved payroll entries in that month yet');
  const files = [];
  for (const r of rows) files.push(await slipFor(r, month));
  await audit(u.id, 'payslips_zip', { month, count: files.length });
  const zip = zipStore(files);
  return new Response(new Uint8Array(zip), { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="Payslips_${monthLong(month).replace(' ', '_')}.zip"`, 'cache-control': 'private, no-store' } });
});
