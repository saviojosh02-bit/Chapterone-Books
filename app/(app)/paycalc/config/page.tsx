import Link from 'next/link';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { loadConfs, loadPolicies, loadRules } from '@/lib/payentryDb';
import { agreedGross, matchRule, resolvePay, type Emp } from '@/lib/payentry';
import { fmt } from '@/lib/paycalc';

export const metadata = { title: 'Payroll configuration · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function Config() {
  const u = await requireUser(); if (u.role !== 'admin') redirect('/paycalc');
  const [rules, confs, pols] = [await loadRules(), await loadConfs(), await loadPolicies()];
  const emps = await sql<Emp[]>`SELECT sid, name, status, work_type, role, bu FROM fin_employee WHERE status = 'Active' ORDER BY sid`;
  const rows = emps.map((e) => { const raw = confs.get(e.sid), rp = resolvePay(raw, matchRule(e.role, rules), pols), c = rp.conf, rule = rp.rule, flags: string[] = [];
    if (!e.role) flags.push('Missing role'); else if (!rule) flags.push('No rule');
    if (!c.structure) flags.push('No pay policy'); else if (c.structure === 'Handbook CTC' && !c.base) flags.push('No base pay'); else if (c.structure === 'Fixed Monthly Gross' && !c.fixed_gross) flags.push('No fixed gross');
    return { e, c, raw, rule, g: agreedGross(c, rule), flags, rp }; });
  const bad = rows.filter((r) => r.flags.length).length;
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Payroll configuration</h1><p>Every active person with their rule and current pay agreement. Open a person to edit their agreement. {bad ? `${bad} need review.` : 'Everyone is set up.'}</p></div></div>
      <div className="card"><div className="pc-wrap"><table className="ppl-t pc-plain">
        <thead><tr><th>Staff ID</th><th>Employee</th><th>Work type</th><th>Role</th><th>Business unit</th><th>Rule</th><th>Pay policy</th><th>Basis</th><th className="rt">Base / rate</th><th className="rt">Monthly gross</th><th>From</th><th>Review</th></tr></thead>
        <tbody>{rows.map(({ e, c, raw, rule, g, flags, rp }) => <tr key={e.sid}><td>{e.sid}</td><td><Link href={`/people/${e.sid}?tab=payroll`}><b>{e.name}</b></Link></td><td>{e.work_type}</td><td>{e.role}</td><td>{e.bu}</td><td>{rule?.code ?? '–'}</td><td>{rp.policyName || '–'}{rp.overridden ? <span className="small muted"> · own</span> : null}</td><td>{c.basis}</td>
          <td className="rt">{c.base ? fmt(c.base) : '–'}</td><td className="rt">{g != null ? fmt(g) : '–'}</td><td>{raw?.eff ?? ''}</td><td>{flags.length ? <span style={{ color: 'var(--bad)' }} className="small">{flags.join(', ')}</span> : <span className="muted">OK</span>}</td></tr>)}</tbody>
      </table></div></div>
    </div>
  );
}
