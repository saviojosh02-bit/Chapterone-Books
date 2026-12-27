import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { loadPolicies, loadRules } from '@/lib/payentryDb';
import RulesGrid from '@/components/payroll/RulesGrid';

export const metadata = { title: 'Payroll rules · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function Rules() {
  const u = await requireUser(); if (u.role !== 'admin') redirect('/paycalc');
  const [rules, pols] = [await loadRules(), await loadPolicies()];
  const use = await sql<{ role: string; n: number }[]>`SELECT lower(role) AS role, count(*)::int AS n FROM fin_employee WHERE status = 'Active' GROUP BY 1`;
  const usage: Record<string, number> = {}; for (const x of use) usage[x.role === 'sales executive' ? 'sales' : x.role] = x.n;
  const missing = use.filter((x) => x.role && !rules.some((r) => r.designation.toLowerCase() === (x.role === 'sales executive' ? 'sales' : x.role)));
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Payroll rules</h1><p>One rule per role: its pay policy, allowances, TDS, retention, PF, professional tax and welfare. Each person&apos;s payroll uses the rule that matches their role in the employee database.</p></div></div>
      {missing.length > 0 && <div className="card" style={{ marginBottom: 12 }}><p className="small" style={{ margin: 0, color: 'var(--bad)' }}>Active people whose role has no rule: {missing.map((m) => `${m.role} (${m.n})`).join(', ')}.</p></div>}
      <RulesGrid rules={rules} editable usage={usage} policies={pols.filter((p) => p.active).map((p) => p.name)} />
    </div>
  );
}
