import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { FIELDS, forViewer, inr, initials, monthLabel, dateLabel, fyOf, type Employee } from '@/lib/people';
import EmployeeEdit from '@/components/people/EmployeeEdit';
import LiveFilters from '@/components/LiveFilters';
import EmpPayTable from '@/components/EmpPayTable';
import { loadEmpPay } from '@/lib/empPay';
import ConfigCard from '@/components/payroll/ConfigCard';
import { loadConfs, loadPolicies, loadRules } from '@/lib/payentryDb';
import { agreedGross, deriveEntry, matchRule, resolvePay, BLANK_IN } from '@/lib/payentry';

export const dynamic = 'force-dynamic';
type Slip = { m: string; fy: string; bu: string | null; gross: number; tds: number; ret: number; pf: number; other: number; net: number; rel: number; pst: string | null };

export default async function Profile({ params, searchParams }: { params: Promise<{ sid: string }>; searchParams: Promise<{ tab?: string; fy?: string }> }) {
  const { sid } = await params; const { tab = 'general', fy } = await searchParams;
  const user = await requireUser(); const admin = user.role === 'admin';
  const [row] = await sql<Employee[]>`SELECT sid, name, status, work_type, role, bu, data FROM fin_employee WHERE sid = ${sid}`;
  if (!row) notFound();
  const e = forViewer(row, admin);
  const slips = await sql<Slip[]>`
    SELECT m, fy, data->>'bu' AS bu, COALESCE((data->>'gross')::numeric,0)::float AS gross, COALESCE((data->>'tds')::numeric,0)::float AS tds, COALESCE((data->>'ret')::numeric,0)::float AS ret,
      (COALESCE((data->>'epf')::numeric,0) + COALESCE((data->>'pt')::numeric,0))::float AS pf,
      (COALESCE((data->>'lwf')::numeric,0) + COALESCE((data->>'oded')::numeric,0))::float AS other,
      COALESCE((data->>'net')::numeric,0)::float AS net, COALESCE((data->>'rel')::numeric,0)::float AS rel, data->>'pst' AS pst
    FROM fin_payslip WHERE sid = ${sid} ORDER BY m DESC`;
  const pc = admin ? await (async () => {
    const [rules, confs, pols] = [await loadRules(), await loadConfs(), await loadPolicies()]; const raw = confs.get(sid), rp = resolvePay(raw, matchRule(row.role, rules), pols);
    const s = deriveEntry(row, new Date().toISOString().slice(0, 7), rp.conf, rp.rule, { ...BLANK_IN });
    const g = agreedGross(rp.conf, rp.rule);
    return { conf: raw ?? null, rolePolicy: rp.rule?.policy ?? '', policies: pols.filter((p) => p.active).map((p) => p.name), summary: { rule: rp.rule ? `${rp.rule.designation} (${rp.rule.code})` : '', policy: rp.policyName, gross: g, net: g == null ? null : s.net, ctc: g == null ? null : s.ctc, flags: s.flags.filter((f) => f !== 'Inactive in employee master'),
      items: [['TDS', s.tds_pct ? `${s.tds_pct * 100}%` : 'None'], ['Retention', rp.rule?.ret_app ? `${rp.rule.ret_pct * 100}% · ${s.ret_treat}` : 'None'], ['PF (employee / employer)', `₹${s.epf} / ₹${s.erpf}`], ['Prof. tax / LWF', `₹${s.pt} / ₹${s.lwf}`]] as [string, string][] } };
  })() : null;
  const tabs = [['general', 'General'], ['payroll', 'Payroll'], ['retention', 'Retention'], ...(admin ? [['bank', 'Bank & ID']] : [])];
  const cur = fyOf(new Date().toISOString().slice(0, 7));
  const fyList = [...new Set([cur, ...slips.map((x) => x.fy)])].sort().reverse();
  const fyNow = fy && fyList.includes(fy) ? fy : cur;
  const fyName = (f: string) => { const m = /^FY(\d\d)-(\d\d)$/.exec(f); return m ? `FY 20${m[1]}-20${m[2]}` : f; };
  const payAll = tab === 'payroll' ? await loadEmpPay(sid) : [];
  const payFy = payAll.filter((x) => x.fy === fyNow);
  const ytd = slips.filter((s) => s.fy === fyNow);
  const sum = (a: Slip[], k: keyof Slip) => a.reduce((s, x) => s + (Number(x[k]) || 0), 0);
  const last12 = slips.slice(0, 12);
  const ded = (s: Slip) => s.tds + s.ret + s.pf + s.other;
  const held = sum(slips, 'ret') - sum(slips, 'rel');
  const F = (g: string) => FIELDS.filter((f) => f.group === g && (admin || !f.sensitive));
  const grid = (g: string, title: string) => F(g).length ? (
    <div className="card ppl-box"><h3>{title}</h3><dl className="ppl-dl">{F(g).map((f) => <div key={f.key} className={f.type === 'area' ? 'wide' : ''}><dt>{f.label}</dt><dd>{f.type === 'date' ? dateLabel(e.data[f.key]) : (f.key === 'salary' && String(e.data[f.key]) === '0') ? '–' : String(e.data[f.key] ?? '–') || '–'}</dd></div>)}</dl></div>
  ) : null;
  return (
    <div className="ppl">
      <div className="ppl-crumb"><Link href="/people">‹ Employees</Link></div>
      <div className="card ppl-head">
        <div className="ppl-hl">
          <span className="ppl-av big">{initials(e.name)}</span>
          <div><h1>{e.name}</h1><div className="muted">{e.sid}{e.data.coworker ? ` · ${e.data.coworker}` : ''}</div></div>
          <span className={`pill ${e.status === 'Active' ? 'ok' : 'grey'}`}>{e.status}</span>
          {e.data.resignation ? <span className="pill warn">Resignation process started</span> : null}
          {e.data.probation ? <span className="pill sky">Probation period</span> : null}
        </div>
        {admin && <EmployeeEdit emp={row} />}
        <div className="ppl-meta">
          <div><span>Role</span><b>{e.role || '–'}</b></div>
          <div><span>Business unit</span><b>{e.bu || '–'}</b></div>
          <div><span>Work type</span><b>{e.work_type || '–'}</b></div>
          <div><span>Enrolled</span><b>{dateLabel(e.data.enrolment)}</b></div>
        </div>
      </div>
      <div className="tabs">{tabs.map(([k, l]) => <Link key={k} href={`/people/${sid}?tab=${k}`} className={tab === k ? 'active' : ''}>{l}</Link>)}</div>

      {tab === 'general' && <div className="ppl-cols">{grid('personal', 'Personal')}{grid('contact', 'Contact')}{grid('work', 'Work')}</div>}

      {tab === 'payroll' && <>
        {pc && <ConfigCard sid={sid} conf={pc.conf ? { ...pc.conf } : null} rolePolicy={pc.rolePolicy} policies={pc.policies} summary={pc.summary} />}
        <div className="ppl-stats">
          <div className="ppl-stat"><span>Net paid · {fyNow}</span><b>{inr(sum(ytd, 'net'))}</b><small>{ytd.length} payslips</small></div>
          <div className="ppl-stat"><span>Average net</span><b>{last12.length ? inr(sum(last12, 'net') / last12.length) : '–'}</b><small>last {last12.length} payslips</small></div>
          <div className="ppl-stat"><span>Last payslip</span><b>{slips[0] ? inr(slips[0].net) : '–'}</b><small>{slips[0] ? `${monthLabel(slips[0].m)} · ${slips[0].pst ?? ''}` : 'none yet'}</small></div>
          <div className="ppl-stat"><span>Deductions · {fyNow}</span><b>{inr(ytd.reduce((s, x) => s + ded(x), 0))}</b><small>TDS, retention, PF, PT, other</small></div>
        </div>
        <div className="card">
          <LiveFilters className="ppl-filters" keep={{ tab: 'payroll' }}>
            <select name="fy" defaultValue={fyNow} aria-label="Period">{fyList.map((f) => <option key={f} value={f}>{fyName(f)}</option>)}</select>
          </LiveFilters>
          <EmpPayTable pay={payFy} yearless />
        </div>
      </>}

      {tab === 'retention' && <>
        <div className="ppl-stats">
          <div className="ppl-stat"><span>Total retention benefit</span><b>{inr(sum(slips, 'ret'))}</b><small>FY25-26 and FY26-27</small></div>
          <div className="ppl-stat"><span>Released</span><b>{inr(sum(slips, 'rel'))}</b></div>
          <div className="ppl-stat"><span>Balance held</span><b>{inr(held)}</b>{e.status === 'Inactive' && held > 0 && <small>to settle: person is inactive</small>}</div>
        </div>
        <div className="card">{(() => {
          let tr = 0, b = 0;
          const rows = [...slips].reverse().filter((x) => x.ret || x.rel).map((x) => { tr += x.rel; b += x.ret - x.rel; return { ...x, tr, b }; });
          if (!rows.length) return <div className="muted small">No retention has been cut for this person.</div>;
          return <div className="pc-wrap"><table className="ppl-t pc-plain dash-tbl"><thead><tr><th>Payroll month</th><th className="rt">Retention</th><th className="rt">Released</th><th className="rt">Total released</th><th className="rt">Balance</th></tr></thead>
            <tbody>{rows.map((x) => <tr key={x.m + x.bu}><td><b>{monthLabel(x.m)}</b></td><td className="rt">{x.ret ? inr(x.ret) : '–'}</td><td className="rt">{x.rel ? inr(x.rel) : '–'}</td><td className="rt">{x.tr ? inr(x.tr) : '–'}</td><td className="rt"><b>{inr(x.b)}</b></td></tr>)}</tbody>
            <tfoot><tr><td><b>Total</b></td><td className="rt">{inr(sum(slips, 'ret'))}</td><td className="rt">{inr(sum(slips, 'rel'))}</td><td className="rt">{inr(sum(slips, 'rel'))}</td><td className="rt"><b>{inr(held)}</b></td></tr></tfoot></table></div>;
        })()}</div>
      </>}

      {tab === 'bank' && admin && <div className="ppl-cols">{grid('id', 'Tax and statutory IDs')}{grid('bank', 'Bank account')}
        {Array.isArray(e.data.checks) || e.data.checks ? <div className="card ppl-box"><h3>Data checks</h3><p className="small" style={{ color: 'var(--bad)' }}>{String(e.data.checks)}</p></div> : null}</div>}
    </div>
  );
}
