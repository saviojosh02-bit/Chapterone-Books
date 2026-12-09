import { currentMonth, fyLabel, fyOf, isMonth, periodFrom, type Period } from './months';
import type { Filters } from './metrics';
import { intParam, str } from './params';

export type ReportParams = { fy: number; q?: number; pm?: string; period: Period; filters: Filters; qs: string };
export function parseReportParams(sp: Record<string, string | string[] | undefined>): ReportParams {
  const fy = intParam(sp.fy) ?? fyOf(currentMonth());
  const q = (() => { const n = intParam(sp.q); return n && n <= 4 ? n : undefined; })();
  const pmRaw = str(sp.pm);
  const pm = isMonth(pmRaw) && fyOf(pmRaw) === fy ? pmRaw : undefined;
  const period = periodFrom({ fy, q, month: pm });
  const filters: Filters = { entityId: intParam(sp.entity), buId: intParam(sp.bu), deptId: intParam(sp.dept), bankAccountId: intParam(sp.account) };
  const p = new URLSearchParams();
  p.set('fy', String(fy)); if (q) p.set('q', String(q)); if (pm) p.set('pm', pm);
  for (const [k, v] of [['entity', filters.entityId], ['bu', filters.buId], ['dept', filters.deptId], ['account', filters.bankAccountId]] as const) if (v) p.set(k, String(v));
  return { fy, q, pm, period, filters, qs: p.toString() };
}
export { fyLabel };
