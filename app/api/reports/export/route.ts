import { sql } from '@/lib/db';
import { apiUser, audit, handler } from '@/lib/auth';
import { expenseBreakdown, refData, revenueBreakdown, summary } from '@/lib/metrics';
import { parseReportParams } from '@/lib/reportParams';

const esc = (v: unknown) => {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`; // guard against spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const n2 = (v: number | null | undefined) => (v === null || v === undefined ? '' : (Math.round(v * 100) / 100).toFixed(2));

export const GET = handler(async (req) => {
  const user = await apiUser(req);
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { period: p, filters: fl } = parseReportParams(sp);
  const ref = await refData();
  const name = (list: { id: number; name: string }[], id?: number) => (id ? list.find((x) => x.id === id)?.name ?? '' : 'All');
  const [s, bu, cat, dept] = await Promise.all([summary(p, fl), revenueBreakdown(p, fl, 'bu'), expenseBreakdown(p, fl, 'category'), expenseBreakdown(p, fl, 'department')]);
  const buExp = await expenseBreakdown(p, fl, 'bu');
  const cond = sql`${fl.buId ? sql`AND l.bu_id = ${fl.buId}` : sql``} ${fl.deptId ? sql`AND l.department_id = ${fl.deptId}` : sql``} ${fl.entityId ? sql`AND l.entity_id = ${fl.entityId}` : sql``}`;
  const accrual = await sql`SELECT to_char(l.accrual_month,'YYYY-MM') AS month, l.source, l.source_id, l.source_date, l.description, b.name AS bu, d.name AS dept, c.name AS cat, l.amount, l.memo
    FROM v_accrual_lines l JOIN business_units b ON b.id=l.bu_id JOIN expense_categories c ON c.id=l.category_id LEFT JOIN departments d ON d.id=l.department_id
    WHERE l.accrual_month >= ${p.from} AND l.accrual_month < ${p.to} ${cond} ORDER BY l.accrual_month, l.source_date`;
  const cash = await sql`SELECT l.paid_date, l.kind, l.bank_txn_id, l.description, b.name AS bu, d.name AS dept, c.name AS cat, l.amount
    FROM v_cash_paid_lines l JOIN business_units b ON b.id=l.bu_id JOIN expense_categories c ON c.id=l.category_id LEFT JOIN departments d ON d.id=l.department_id
    WHERE l.paid_date >= ${p.from} AND l.paid_date < ${p.to} ${cond} ${fl.bankAccountId ? sql`AND l.bank_account_id = ${fl.bankAccountId}` : sql``} ORDER BY l.paid_date`;
  const revenue = await sql`SELECT to_char(r.month,'YYYY-MM') AS month, e.name AS entity, b.name AS bu, r.invoices_raised, r.cash_received, r.billing_target, r.collection_target
    FROM revenue_entries r JOIN entities e ON e.id=r.entity_id JOIN business_units b ON b.id=r.bu_id
    WHERE r.month >= ${p.from} AND r.month < ${p.to} ${fl.entityId ? sql`AND r.entity_id=${fl.entityId}` : sql``} ${fl.buId ? sql`AND r.bu_id=${fl.buId}` : sql``}
    ORDER BY r.month, e.sort, b.sort`;

  const L: string[] = [];
  const row = (...c: unknown[]) => L.push(c.map(esc).join(','));
  row('Chapterone Books — Monthly report'); row('Period', p.label, `${p.from} to ${p.to} (exclusive)`);
  row('Entity', name(ref.entities, fl.entityId)); row('Business unit', name(ref.bus, fl.buId)); row('Department', name(ref.departments, fl.deptId)); row('Bank account', name(ref.bankAccounts, fl.bankAccountId));
  row('Generated', new Date().toISOString(), 'by', user.email); row();
  row('SUMMARY', 'Amount (INR)');
  ([['Invoices raised', s.invoices], ['Cash received', s.cash], ['Billing target', s.billingTarget], ['Collection target', s.collectionTarget],
    ['Invoices vs target (achieved %)', s.billingTarget ? s.invoicesVsTarget / s.billingTarget * 100 : null], ['Cash vs target (achieved %)', s.collectionTarget ? s.cashVsTarget / s.collectionTarget * 100 : null],
    ['Accrued operating expenses', s.accrued], ['  from card charges', s.accruedCard], ['  from bank withdrawals', s.accruedBank], ['  from recorded accruals', s.accruedRecorded],
    ['Operating cash paid', s.cashPaid], ['Bank deposits', s.deposits], ['Bank-derived operating income', s.bankOperatingIncome], ['Total bank outflow', s.outflow],
    ['  operating payments', s.wdOperating], ['  non-operating payments', s.wdNonOperating], ['  internal transfers', s.wdInternal], ['  unmapped withdrawals', s.wdUnmapped],
    ['Unmapped card charges', s.cardUnmapped], ['Total unmapped', s.unmappedAmount], ['Transactions awaiting mapping', s.awaitingCount]] as [string, number | null][])
    .forEach(([k, v]) => row(k, k.startsWith('Transactions') ? v : n2(v)));
  row(); row('BY BUSINESS UNIT', 'Invoices', 'Cash received', 'Billing target', 'Collection target', 'Accrued expenses', 'Operating cash paid');
  const ids = new Set([...bu.map((r) => r.id), ...buExp.map((r) => r.id)]);
  for (const id of ids) {
    const r = bu.find((x) => x.id === id); const e = buExp.find((x) => x.id === id);
    if (fl.buId && id !== fl.buId) continue;
    row(r?.name ?? e?.name, n2(r?.invoices ?? 0), n2(r?.cash ?? 0), n2(r?.billing_target), n2(r?.collection_target), n2(e?.accrued ?? 0), n2(e?.paid ?? 0));
  }
  row(); row('BY EXPENSE CATEGORY', 'Accrued', 'Operating cash paid'); cat.forEach((r) => row(r.name, n2(r.accrued), n2(r.paid)));
  row(); row('BY DEPARTMENT', 'Accrued', 'Operating cash paid'); dept.forEach((r) => row(r.name, n2(r.accrued), n2(r.paid)));
  row(); row('REVENUE ENTRIES', 'Month', 'Entity', 'Business unit', 'Invoices raised', 'Cash received', 'Billing target', 'Collection target');
  revenue.forEach((r) => row('', r.month, r.entity, r.bu, r.invoices_raised === null ? 'Not entered' : n2(r.invoices_raised), r.cash_received === null ? 'Not entered' : n2(r.cash_received), n2(r.billing_target), n2(r.collection_target)));
  row(); row('ACCRUED EXPENSE LINES', 'Accrual month', 'Source', 'Source id', 'Transaction date', 'Description', 'Business unit', 'Department', 'Category', 'Amount', 'Memo');
  accrual.forEach((r) => row('', r.month, r.source, r.source_id, r.source_date, r.description, r.bu, r.dept, r.cat, n2(r.amount), r.memo));
  row(); row('OPERATING CASH PAID LINES', 'Paid on', 'Kind', 'Bank txn id', 'Description', 'Business unit', 'Department', 'Category', 'Amount');
  cash.forEach((r) => row('', r.paid_date, r.kind, r.bank_txn_id, r.description, r.bu, r.dept, r.cat, n2(r.amount)));

  await audit(user.id, 'report_exported', { period: p.label, ...fl });
  const fname = `chapterone-report-${p.label.replace(/[^A-Za-z0-9]+/g, '-')}.csv`;
  return new Response('﻿' + L.join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${fname}"`, 'Cache-Control': 'no-store' },
  });
});
