/** Payroll rules, payroll configuration (current pay agreement) and the monthly payroll entry formulas. Mirrors the Chapterone payroll workbook. */
export const STRUCTURES = ['Handbook CTC', 'Fixed Monthly Gross', 'Variable / Rate', 'Variable / Commission', 'Custom / Review'] as const;
export const PAY_BASES = ['Monthly', 'Per Class / Rate'] as const;
export const ENTRY_STATUSES = ['Draft', 'Approved'] as const;
export const PAY_STATUSES = ['Pending', 'Scheduled', 'Paid', 'Held'] as const;
export const FYS = (m: string) => { const [y, mo] = m.split('-').map(Number); const s = mo >= 4 ? y : y - 1; return `FY${String(s).slice(2)}-${String(s + 1).slice(2)}`; };

export type Policy = { name: string; structure: string; hra: number | null; sa: number | null; na: number | null; notes: string; active: boolean };
export type Rule = { policy: string; designation: string; code: string; guidance: string; basis: string; base_pay: number | null; hra: number; sa: number; na: number;
  tds_app: boolean; tds_pct: number; tds_basis: string; ret_app: boolean; ret_pct: number; ret_basis: string; epf: number; erpf: number; pt: number; lwf: number; source: string; notes: string };
export type Conf = { sid: string; structure: string; basis: string; base: number | null; fixed_gross: number | null; eff: string };

const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
export const r2 = (x: number) => Math.round(x * 100) / 100;

/** Roles are matched to a rule by designation. A few role names are shared with another designation. */
export function matchRule(role: string, rules: Rule[]): Rule | undefined {
  const r = role === 'Sales Executive' ? 'Sales' : role;
  return rules.find((x) => x.designation.toLowerCase() === r.trim().toLowerCase());
}
/**
 * The pay policy that applies to a person: their own override if they have one, otherwise the policy set on their role.
 * Returns the agreement and rule with the policy's calculation type and any allowance percentages filled in, so the formulas below need no changes.
 */
export function resolvePay(conf: Conf | undefined, rule: Rule | undefined, policies: Policy[]): { conf: Conf; rule: Rule | undefined; policy: Policy | undefined; policyName: string; overridden: boolean } {
  const byName = (n: string) => policies.find((p) => p.name.toLowerCase() === n.trim().toLowerCase());
  const own = conf?.structure ? byName(conf.structure) : undefined;
  const policy = own ?? (rule?.policy ? byName(rule.policy) : undefined);
  const out: Conf = { sid: conf?.sid ?? '', structure: policy?.structure ?? '', basis: conf?.basis ?? '', base: conf?.base ?? null, fixed_gross: conf?.fixed_gross ?? null, eff: conf?.eff ?? '2000-01-01' };
  const r = rule && policy ? { ...rule, hra: policy.hra ?? rule.hra, sa: policy.sa ?? rule.sa, na: policy.na ?? rule.na } : rule;
  return { conf: out, rule: r, policy, policyName: policy?.name ?? '', overridden: !!own };
}
export const retTreatment = (rule?: Rule): 'None' | 'CTC Provision' | 'Payroll Hold' | 'Review' =>
  !rule || !rule.ret_app ? 'None' : rule.source === 'CTC Handbook' ? 'CTC Provision' : /gross/i.test(rule.ret_basis) ? 'Payroll Hold' : 'Review';

/** Monthly gross an agreement gives, before bonus. Null for variable pay. */
export function agreedGross(conf: Conf | undefined, rule: Rule | undefined): number | null {
  if (!conf) return null;
  if (conf.structure === 'Handbook CTC') return r2(num(conf.base) * (1 + num(rule?.hra) + num(rule?.sa) + num(rule?.na)));
  if (conf.structure === 'Fixed Monthly Gross') return num(conf.fixed_gross);
  return null;
}
export const isVariable = (structure: string | undefined) => !structure || ['Variable / Rate', 'Variable / Commission', 'Custom / Review'].includes(structure);

export type Inputs = { manual: number; bonus_extra: number; other_ded: number; salary_hold: number; release: number; fnf: number; adjust: number; adjust_note: string; notes: string; actual_pay_date: string };
export const BLANK_IN: Inputs = { manual: 0, bonus_extra: 0, other_ded: 0, salary_hold: 0, release: 0, fnf: 0, adjust: 0, adjust_note: '', notes: '', actual_pay_date: '' };
export type Emp = { sid: string; name: string; status: string; work_type: string; role: string; bu: string };

export type Snap = {
  fy: string; month: string; name: string; status: string; wt: string; role: string; bu: string; code: string; applies: boolean; structure: string; basis: string;
  base: number; fixed: number; manual: number; hra: number; sa: number; na: number; q: number; bonus_auto: number; bonus: number; final: number; source: string;
  tds_pct: number; tds: number; ret_pct: number; ret: number; ret_treat: string; epf: number; erpf: number; pt: number; lwf: number;
  other_ded: number; salary_hold: number; release: number; fnf: number; adjust: number; net: number; ctc: number; std_pay_date: string; flags: string[];
};

const monthStart = (m: string) => m + '-01';
export function stdPayDate(m: string) { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo, 5)); return d.toISOString().slice(0, 10); }

/** The workbook's Monthly_Payroll_Entry row, as numbers. */
export function deriveEntry(e: Emp, month: string, conf: Conf | undefined, rule: Rule | undefined, inp: Inputs): Snap {
  const flags: string[] = [];
  const structure = conf?.structure ?? '';
  const active = e.status === 'Active';
  const applies = !!structure && active && monthStart(month) >= (conf?.eff ?? '2000-01-01');
  if (!e.role.trim()) flags.push('Missing role'); else if (!rule) flags.push('No rule matches this role');
  if (!structure) flags.push('No pay policy for this role');
  {
    if (conf?.structure === 'Handbook CTC' && !num(conf.base)) flags.push('Missing base pay');
    if (conf?.structure === 'Fixed Monthly Gross' && !num(conf.fixed_gross)) flags.push('Missing fixed gross');
    if (conf && monthStart(month) < conf.eff) flags.push('Agreement starts after this month');
  }
  if (!active) flags.push('Inactive in employee master');
  const q = agreedGross(conf, rule);
  const variable = isVariable(structure);
  const base = num(conf?.base), manual = num(inp.manual);
  const hra = num(rule?.hra), sa = num(rule?.sa), na = num(rule?.na);
  // For fixed and handbook pay the part of the calculation total above the agreed gross is extra pay, shown as bonus.
  const bonus_auto = !variable && q != null && manual > q ? r2(manual - q) : 0;
  if (!variable && q != null && manual && manual < q) flags.push(`Calculation total is ₹${Math.round(q - manual).toLocaleString('en-IN')} below the agreed gross`);
  const bonus = r2(bonus_auto + num(inp.bonus_extra));
  const final = !active ? 0 : r2((variable ? manual : q ?? 0) + bonus);
  const source = !active ? 'Excluded - inactive' : variable ? 'Imported from calculation' : conf?.structure === 'Handbook CTC' ? 'Auto - base pay + rule' : 'Auto - fixed gross agreement';
  const ap = applies;
  const tds_pct = ap && rule?.tds_app ? num(rule.tds_pct) : 0, ret_pct = ap && rule?.ret_app ? num(rule.ret_pct) : 0;
  const tds = r2(final * tds_pct);
  const treat = retTreatment(rule);
  const ret = ap ? r2(/base/i.test(rule?.ret_basis ?? '') ? base * ret_pct : final * ret_pct) : 0;
  const epf = ap ? num(rule?.epf) : 0, erpf = ap ? num(rule?.erpf) : 0, pt = ap ? num(rule?.pt) : 0, lwf = ap ? num(rule?.lwf) : 0;
  const net = r2(final - tds - (treat === 'Payroll Hold' ? ret : 0) - epf - pt - lwf - num(inp.other_ded) - num(inp.salary_hold) + num(inp.release) + num(inp.fnf) + num(inp.adjust));
  const ctc = r2(final + erpf + (treat === 'CTC Provision' ? ret : 0));
  return { fy: FYS(month), month, name: e.name, status: e.status, wt: e.work_type, role: e.role, bu: e.bu, code: rule?.code ?? '', applies, structure, basis: conf?.basis ?? '', base, fixed: num(conf?.fixed_gross), manual,
    hra, sa, na, q: q ?? 0, bonus_auto, bonus, final, source, tds_pct, tds, ret_pct, ret, ret_treat: treat, epf, erpf, pt, lwf, other_ded: num(inp.other_ded), salary_hold: num(inp.salary_hold),
    release: num(inp.release), fnf: num(inp.fnf), adjust: num(inp.adjust), net, ctc, std_pay_date: stdPayDate(month), flags };
}

export type EntryRow = { month: string; sid: string; status: string; pay_status: string; data: { in: Inputs; snap: Snap } };
