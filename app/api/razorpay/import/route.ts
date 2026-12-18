import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { parseRazorpay } from '@/lib/razorpayParse';

export const maxDuration = 60;
const r2 = (n: number) => Math.round(n * 100) / 100;
const ml = (m: string) => m.slice(0, 7);

/**
 * mode=review reads the combined report and says what would be added, without saving anything.
 * mode=import saves it. Payments and settlements are keyed by their Razorpay ids, and months already in the
 * history are never added again, so uploading overlapping reports can never count anything twice.
 */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const fd = await req.formData();
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) throw new HttpError(400, 'Choose the Razorpay report');
  if (file.size > 8_000_000) throw new HttpError(400, 'The file is larger than 8 MB');
  const mode = String(fd.get('mode')) === 'import' ? 'import' : 'review';
  const scope = String(fd.get('scope') ?? '').slice(0, 80);
  let scopeMonths: string[] = [];
  try { scopeMonths = (JSON.parse(String(fd.get('months') ?? '[]')) as string[]).filter((m) => /^\d{4}-\d{2}$/.test(m)); } catch { /* ignore */ }

  // replace=YYYY-MM: that month's saved payments and settlements are removed and the file's rows for it go in instead
  const replace = /^\d{4}-\d{2}$/.test(String(fd.get('replace') ?? '')) ? String(fd.get('replace')) : '';

  let rep;
  try { rep = parseRazorpay(await file.arrayBuffer(), file.name); } catch (e) { throw new HttpError(400, (e as Error).message); }

  const hist = new Set((await sql<{ m: string }[]>`SELECT to_char(month,'YYYY-MM') AS m FROM rz_history`).map((x) => x.m));
  if (replace && hist.has(replace)) throw new HttpError(400, 'That month is in the Razorpay history and cannot be replaced');
  const rm = replace ? `${replace}-01` : '0001-01-01';
  const payIds = rep.payments.map((p) => p.id).concat(rep.refunds.map((p) => p.id));
  const setIds = rep.settlements.map((s) => s.id);
  const havePay = new Set(payIds.length ? (await sql<{ id: string }[]>`SELECT payment_id AS id FROM rz_payments WHERE payment_id IN ${sql(payIds)} AND month <> ${rm}`).map((x) => x.id) : []);
  const haveSet = new Set(setIds.length ? (await sql<{ id: string }[]>`SELECT settlement_id AS id FROM rz_settlements WHERE settlement_id IN ${sql(setIds)} AND month <> ${rm}`).map((x) => x.id) : []);

  const newPay = rep.payments.filter((p) => !hist.has(ml(p.month)) && !havePay.has(p.id));
  const newRef = rep.refunds.filter((p) => !hist.has(ml(p.month)) && !havePay.has(p.id));
  const newSet = rep.settlements.filter((s) => !hist.has(ml(s.month)) && !haveSet.has(s.id));
  const skipPay = rep.payments.length + rep.refunds.length - newPay.length - newRef.length;
  const skipSet = rep.settlements.length - newSet.length;

  const bank = await sql<{ p: string; dep: number }[]>`SELECT p, dep FROM fin_bank WHERE dep > 0 AND p ILIKE '%razorpay%'`;
  const found = (s: { utr: string; amount: number }) => !!s.utr && bank.some((b) => b.p.includes(s.utr) && Math.abs(b.dep - s.amount) < 0.01);

  // settlements that payments point to but that are in neither this report nor the system yet
  const known = new Set([...setIds, ...haveSet]);
  const stored = new Set((await sql<{ id: string }[]>`SELECT settlement_id AS id FROM rz_settlements WHERE month <> ${rm}`).map((x) => x.id));
  const pend = new Map<string, number>();
  for (const p of rep.payments) if (!hist.has(ml(p.month)) && p.settlement_id && !known.has(p.settlement_id) && !stored.has(p.settlement_id)) pend.set(p.settlement_id, r2((pend.get(p.settlement_id) ?? 0) + p.amount - p.fee));

  const months = [...new Set([...rep.payments, ...rep.refunds, ...rep.settlements].map((x) => ml(x.month)))].sort().map((m) => {
    const pp = rep.payments.filter((p) => ml(p.month) === m), np = newPay.filter((p) => ml(p.month) === m), ss = newSet.filter((s) => ml(s.month) === m);
    return {
      m, inScope: scopeMonths.length ? scopeMonths.includes(m) : true, inHistory: hist.has(m),
      payments: pp.length, newPayments: np.length, gross: r2(np.reduce((a, p) => a + p.amount, 0)), fee: r2(np.reduce((a, p) => a + p.fee, 0)), gst: r2(np.reduce((a, p) => a + p.gst, 0)),
      refunds: r2(newRef.filter((p) => ml(p.month) === m).reduce((a, p) => a + p.amount, 0)),
      newSettlements: ss.length, settled: r2(ss.reduce((a, s) => a + s.amount, 0)), inBank: ss.filter(found).length,
    };
  });
  const summary = {
    file: { name: rep.name, rows: rep.rows, payments: rep.payments.length, refunds: rep.refunds.length, settlements: rep.settlements.length, ignored: rep.ignored },
    months, added: { payments: newPay.length, refunds: newRef.length, settlements: newSet.length }, skipped: { payments: skipPay, settlements: skipSet },
    pending: { n: pend.size, amount: r2([...pend.values()].reduce((a, b) => a + b, 0)) },
  };
  if (mode === 'review') return NextResponse.json({ ok: true, ...summary });

  if (replace && ![...rep.payments, ...rep.refunds].some((p) => ml(p.month) === replace) && !rep.settlements.some((x) => ml(x.month) === replace)) throw new HttpError(400, `This report has no rows for ${replace}, so nothing was replaced`);
  if (!replace && !newPay.length && !newRef.length && !newSet.length) return NextResponse.json({ ok: true, ...summary, nothingNew: true });
  const importId = await sql.begin(async (tx) => {
    if (replace) {
      await tx`DELETE FROM rz_payments WHERE month = ${rm}`;
      await tx`DELETE FROM rz_settlements WHERE month = ${rm}`;
    }
    const [imp] = await tx<{ id: number }[]>`INSERT INTO rz_imports (filename, scope, rows_total, payments_new, payments_skipped, settlements_new, settlements_skipped, imported_by)
      VALUES (${rep.name.slice(0, 255)}, ${scope}, ${rep.rows}, ${newPay.length + newRef.length}, ${skipPay}, ${newSet.length}, ${skipSet}, ${user.id}) RETURNING id`;
    const prow = [
      ...newPay.map((p) => ({ payment_id: p.id, paid_at: p.at, month: p.month, kind: 'payment', amount: p.amount, fee: p.fee, gst: p.gst, settlement_id: p.settlement_id || null, method: p.method, import_id: imp.id })),
      ...newRef.map((p) => ({ payment_id: p.id, paid_at: p.at, month: p.month, kind: 'refund', amount: p.amount, fee: 0, gst: 0, settlement_id: p.settlement_id || null, method: '', import_id: imp.id })),
    ];
    for (let i = 0; i < prow.length; i += 400) {
      const chunk = prow.slice(i, i + 400);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (tx as any)`INSERT INTO rz_payments ${(tx as any)(chunk, 'payment_id', 'paid_at', 'month', 'kind', 'amount', 'fee', 'gst', 'settlement_id', 'method', 'import_id')} ON CONFLICT (payment_id) DO NOTHING`;
    }
    const srow = newSet.map((s) => ({ settlement_id: s.id, settled_at: s.at, month: s.month, amount: s.amount, utr: s.utr, import_id: imp.id }));
    for (let i = 0; i < srow.length; i += 400) {
      const chunk = srow.slice(i, i + 400);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (tx as any)`INSERT INTO rz_settlements ${(tx as any)(chunk, 'settlement_id', 'settled_at', 'month', 'amount', 'utr', 'import_id')} ON CONFLICT (settlement_id) DO NOTHING`;
    }
    return imp.id;
  });
  await audit(user.id, 'razorpay_imported', { importId, replace: replace || undefined, file: rep.name, scope, payments: newPay.length, refunds: newRef.length, settlements: newSet.length, skipped: skipPay + skipSet });
  return NextResponse.json({ ok: true, ...summary, importId });
});
