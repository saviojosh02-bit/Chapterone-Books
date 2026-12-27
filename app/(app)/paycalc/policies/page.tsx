import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { loadPolicies, loadRules, loadConfs } from '@/lib/payentryDb';
import { matchRule, resolvePay } from '@/lib/payentry';
import PolicyGrid from '@/components/payroll/PolicyGrid';

export const metadata = { title: 'Pay policies · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function Policies() {
  const u = await requireUser(); if (u.role !== 'admin') redirect('/paycalc');
  const [pols, rules, confs] = [await loadPolicies(), await loadRules(), await loadConfs()];
  const emps = await sql<{ sid: string; role: string }[]>`SELECT sid, role FROM fin_employee WHERE status = 'Active'`;
  const people: Record<string, number> = {};
  for (const e of emps) { const rp = resolvePay(confs.get(e.sid), matchRule(e.role, rules), pols); if (rp.policyName) people[rp.policyName] = (people[rp.policyName] ?? 0) + 1; }
  const rows = pols.map((p) => ({ ...p, roles: rules.filter((r) => r.policy === p.name).map((r) => r.designation), people: people[p.name] ?? 0 }));
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Pay policies</h1><p>The handbook pay structures. Each role is set to one policy in Payroll rules, and every person in that role follows it. When the handbook changes, add or edit the policy here and move the roles to it.</p></div></div>
      <PolicyGrid rows={rows} />
    </div>
  );
}
