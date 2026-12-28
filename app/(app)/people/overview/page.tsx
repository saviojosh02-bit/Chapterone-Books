import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { BUSINESS_UNITS, WORK_TYPES, inr, initials, monthLabel } from '@/lib/people';
import { Card, Donut, HBars, Kpi } from '@/components/dash/Dash';
import { fmt } from '@/lib/paycalc';
import ScrollIntoView from '@/components/ScrollIntoView';
import EmployeePicker from '@/components/EmployeePicker';
import FyFilter from '@/components/FyFilter';

export const metadata = { title: 'Employee dashboard · Chapterone Academy' };
export const dynamic = 'force-dynamic';

type Row = { sid: string; name: string; status: string; work_type: string; role: string; bu: string; data: Record<string, unknown>; held: number; last_m: string | null };
const enc = encodeURIComponent;

const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const nextM = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };
const mLong = (m: string) => `${MN[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const R = (n: number) => (n ? fmt(Math.round(n)) : '–');
type Pay = { m: string; fy: string; ctc: number; gross: number; tds: number; ret: number; erpf: number; epf: number; pt: number; lwf: number; other: number; bonus: number; relret: number; net: number; released: number };

export default async function EmpDash({ searchParams }: { searchParams: Promise<{ issue?: string; q?: string; emp?: string; tab?: string; efy?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const all = await sql<Row[]>`
    SELECT e.sid, e.name, e.status, e.work_type, e.role, e.bu, e.data,
      (SELECT max(m) FROM fin_payslip p WHERE p.sid = e.sid) AS last_m,
      COALESCE((SELECT sum(COALESCE((p.data->>'ret')::numeric,0) - COALESCE((p.data->>'rel')::numeric,0)) FROM fin_payslip p WHERE p.sid = e.sid),0)::float AS held
    FROM fin_employee e ORDER BY e.sid`;
  const act = all.filter((r) => r.status === 'Active');
  const cnt = (f: (r: Row) => boolean) => act.filter(f).length;
  const held = act.reduce((s, r) => s + r.held, 0);
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  const str = (r: Row, k: string) => String(r.data[k] ?? '');
  const resigning = act.filter((r) => r.data.resignation);
  const expiring = act.filter((r) => str(r, 'expiry') && str(r, 'expiry') >= today && str(r, 'expiry') <= soon);
  const expired = act.filter((r) => str(r, 'expiry') && str(r, 'expiry') < today);
  const noEmail = act.filter((r) => !str(r, 'email')), noMobile = act.filter((r) => !str(r, 'mobile')), noBank = act.filter((r) => !str(r, 'account'));
  const bus = BUSINESS_UNITS.filter((x) => !x.includes('+'));
  const roles = Object.entries(act.reduce<Record<string, number>>((m, r) => ((m[r.role || 'No role'] = (m[r.role || 'No role'] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const joined = act.filter((r) => str(r, 'enrolment')).sort((a, b) => str(b, 'enrolment').localeCompare(str(a, 'enrolment'))).slice(0, 6);
  // Each issue knows the people behind it, so a click lists them right here.
  const issues: { key: string; label: string; people: Row[]; detail?: (r: Row) => string }[] = [
    { key: 'resigning', label: 'resigning', people: resigning, detail: (r) => (r.data.resignation === true ? 'Resigning' : `Resignation ${str(r, 'resignation')}`) },
    { key: 'expiring', label: 'contracts expiring in the next 60 days', people: expiring, detail: (r) => `Expires ${str(r, 'expiry')}` },
    { key: 'expired', label: 'contracts already past expiry', people: expired, detail: (r) => `Expired ${str(r, 'expiry')}` },
    { key: 'bank', label: 'with no bank account on file', people: noBank, detail: () => 'No bank account' },
    { key: 'email', label: 'with no email', people: noEmail, detail: () => 'No email' },
    { key: 'mobile', label: 'with no mobile number', people: noMobile, detail: () => 'No mobile number' },
  ];
  const d90 = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  const joined90 = act.filter((r) => str(r, 'enrolment') >= d90 && str(r, 'enrolment')).length;
  const [pm] = await sql<{ m: string | null; n: number; ctc: number; gross: number; net: number }[]>`
    SELECT max(m) AS m, count(DISTINCT sid)::int AS n,
      COALESCE(sum(CASE WHEN COALESCE((data->>'ctc')::numeric,0) > 0 THEN (data->>'ctc')::numeric ELSE COALESCE((data->>'gross')::numeric,0) + COALESCE((data->>'erpf')::numeric,0) END),0)::float AS ctc,
      COALESCE(sum((data->>'gross')::numeric),0)::float AS gross, COALESCE(sum((data->>'net')::numeric),0)::float AS net
    FROM fin_payslip WHERE m = (SELECT max(m) FROM fin_payslip WHERE COALESCE(data->>'appr','') <> 'Draft') AND COALESCE(data->>'appr','') <> 'Draft'`;
  const open = issues.find((i) => i.key === sp.issue && i.people.length);

  // Employee search: by name, ID or email. One match opens the payroll table; several give a short list to pick from.
  const term = (sp.q ?? '').replace(/\s*\(E-[^)]*\)\s*$/, '').trim();
  const sidIn = /\((E-[^)]+)\)\s*$/.exec(sp.q ?? '')?.[1];
  const found = sp.emp || sidIn ? all.filter((r) => r.sid === (sp.emp ?? sidIn)) : term ? all.filter((r) => `${r.name} ${r.sid} ${str(r, 'email')}`.toLowerCase().includes(term.toLowerCase())).slice(0, 12) : [];
  const emp = found.length === 1 ? found[0] : null;
  let payAll: Pay[] = [];
  if (emp) {
    payAll = await sql<Pay[]>`
      WITH ap AS (SELECT x.pid, sum(COALESCE((k.data->'pamt'->>x.pid)::numeric, 0)) a, bool_or(k.data->'pamt'->>x.pid IS NULL) nopamt
        FROM fin_bank_map k, jsonb_array_elements_text(k.data->'pay') x(pid) WHERE k.data->>'cls' = 'pay' GROUP BY x.pid),
      av AS (SELECT e->>'m' m, sum((e->>'amt')::numeric) a FROM fin_bank_map k, jsonb_array_elements(COALESCE(k.data->'advm', '[]'::jsonb)) e
        WHERE k.data->>'cls' = 'adv' AND k.data->>'sid' = ${emp.sid} GROUP BY 1)
      SELECT p.m, p.fy,
        (CASE WHEN COALESCE((p.data->>'ctc')::numeric, 0) > 0 THEN (p.data->>'ctc')::numeric ELSE COALESCE((p.data->>'gross')::numeric, 0) + COALESCE((p.data->>'erpf')::numeric, 0) END)::float AS ctc,
        COALESCE((p.data->>'gross')::numeric, 0)::float AS gross, COALESCE((p.data->>'tds')::numeric, 0)::float AS tds, COALESCE((p.data->>'ret')::numeric, 0)::float AS ret,
        COALESCE((p.data->>'erpf')::numeric, 0)::float AS erpf, COALESCE((p.data->>'epf')::numeric, 0)::float AS epf, COALESCE((p.data->>'pt')::numeric, 0)::float AS pt, COALESCE((p.data->>'lwf')::numeric, 0)::float AS lwf,
        (COALESCE((p.data->>'oded')::numeric, 0) + COALESCE((p.data->>'oc')::numeric, 0))::float AS other, COALESCE((p.data->>'allow')::numeric, 0)::float AS bonus, COALESCE((p.data->>'rel')::numeric, 0)::float AS relret,
        COALESCE((p.data->>'net')::numeric, 0)::float AS net,
        LEAST(COALESCE((p.data->>'net')::numeric, 0), CASE WHEN ap.nopamt THEN COALESCE((p.data->>'net')::numeric, 0) ELSE COALESCE(ap.a, 0) + COALESCE(av.a, 0) END)::float AS released
      FROM fin_payslip p LEFT JOIN ap ON ap.pid = p.id LEFT JOIN av ON av.m = p.m
      WHERE p.sid = ${emp.sid} AND COALESCE(p.data->>'appr', '') <> 'Draft' ORDER BY p.m`;
  }
  const fyLabel = (f: string) => { const m = /^FY(\d\d)-(\d\d)$/.exec(f); return m ? `FY 20${m[1]}-20${m[2]}` : f; };
  const fyList = [...new Set(payAll.map((r) => r.fy))].sort().reverse().map((v) => ({ v, label: fyLabel(v) }));
  const efy = fyList.some((f) => f.v === sp.efy) ? sp.efy! : '';
  const pay = efy ? payAll.filter((r) => r.fy === efy) : payAll;
  const PT = pay.reduce((t, r) => ({ ctc: t.ctc + r.ctc, gross: t.gross + r.gross, tds: t.tds + r.tds, ret: t.ret + r.ret, erpf: t.erpf + r.erpf, epf: t.epf + r.epf, pt: t.pt + r.pt, lwf: t.lwf + r.lwf, other: t.other + r.other, bonus: t.bonus + r.bonus, relret: t.relret + r.relret, net: t.net + r.net, released: t.released + r.released }), { ctc: 0, gross: 0, tds: 0, ret: 0, erpf: 0, epf: 0, pt: 0, lwf: 0, other: 0, bonus: 0, relret: 0, net: 0, released: 0 });
  const TABS = [['people', 'People'], ['units', 'Business units'], ['roles', 'Roles'], ['attention', `Attention (${issues.reduce((t, i) => t + i.people.length, 0)})`]] as const;
  const tab = TABS.some((t) => t[0] === sp.tab) ? sp.tab! : sp.issue ? 'attention' : 'people';
  const ik = (k: string) => `/people/overview?issue=${k}#tabs`;
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Employee dashboard</h1><p>Who is on the team, where they work and what their records are missing. Every number opens the matching list.</p></div></div>
      <section className="emp-hero">
        <Link href="/people?status=Active" className="eh-main"><b>{act.length}</b><span>Active people</span></Link>
        <div className="eh-s">
          {WORK_TYPES.map((w) => <Link key={w} href={`/people?status=Active&wt=${w}`}><b>{cnt((r) => r.work_type === w)}</b>{w === 'Partner' ? 'Partners' : w + 's'}</Link>)}
          <Link href="/people?status=Inactive"><b>{all.length - act.length}</b>Inactive</Link>
        </div>
      </section>
      <div className="dash-kpis six">
        <Kpi href="/people/overview?tab=people#tabs" label="Joined last 90 days" value={joined90} sub="active people" />
        <Kpi tone={resigning.length ? 'warn' : undefined} href={resigning.length ? ik('resigning') : '/people/overview?tab=attention#tabs'} label="Resigning" value={resigning.length} sub="active people" />
        <Kpi tone={expiring.length ? 'warn' : undefined} href={expiring.length ? ik('expiring') : '/people/overview?tab=attention#tabs'} label="Contracts expiring" value={expiring.length} sub="next 60 days" />
        <Kpi tone={expired.length ? 'warn' : undefined} href={expired.length ? ik('expired') : '/people/overview?tab=attention#tabs'} label="Contracts expired" value={expired.length} sub="past expiry date" />
        <Kpi tone={noBank.length ? 'warn' : undefined} href={noBank.length ? ik('bank') : '/people/overview?tab=attention#tabs'} label="Bank details missing" value={noBank.length} sub="active people" />
        <Kpi tone={new Set([...noEmail, ...noMobile]).size ? 'warn' : undefined} href={noEmail.length ? ik('email') : noMobile.length ? ik('mobile') : '/people/overview?tab=attention#tabs'} label="Email or mobile missing" value={new Set([...noEmail, ...noMobile]).size} sub="active people" />
      </div>
      <div className="dash-kpis six" id="kpis">
        {emp ? <>
          <Kpi href={`/people/${emp.sid}`} label="Employer CTC" value={R(PT.ctc)} sub={`${emp.name} · ${pay.length} month${pay.length === 1 ? '' : 's'}${efy ? ' · ' + fyLabel(efy) : ''}`} />
          <Kpi href={`/people/${emp.sid}`} label="Gross payroll" value={R(PT.gross)} sub={efy ? fyLabel(efy) : 'all months'} />
          <Kpi href={`/people/${emp.sid}`} label="Net payable" value={R(PT.net)} sub={PT.released > 0 ? `${R(PT.released)} released` : 'not mapped yet'} />
          <Kpi href={`/people/${emp.sid}`} label="Average CTC" value={pay.length ? R(PT.ctc / pay.length) : '–'} sub="per month" />
          <Kpi href={`/people/${emp.sid}`} label="Months on payroll" value={pay.length} sub={pay.length ? `${mLong(pay[0].m)} to ${mLong(pay[pay.length - 1].m)}` : 'no payroll yet'} />
          <Kpi href={`/people/${emp.sid}`} label="Retention held" value={inr(emp.held)} sub={emp.status} />
        </> : <>
          <Kpi href="/paycalc/overview" label="Employer CTC" value={R(pm?.ctc ?? 0)} sub={pm?.m ? mLong(pm.m) : 'no payroll yet'} />
          <Kpi href="/paycalc/overview" label="Gross payroll" value={R(pm?.gross ?? 0)} sub={pm?.m ? mLong(pm.m) : 'no payroll yet'} />
          <Kpi href="/paycalc/overview" label="Net payable" value={R(pm?.net ?? 0)} sub={pm?.m ? mLong(pm.m) : 'no payroll yet'} />
          <Kpi href="/paycalc/overview" label="Average CTC" value={pm?.n ? R(pm.ctc / pm.n) : '–'} sub={pm?.m ? mLong(pm.m) : 'no payroll yet'} />
          <Kpi href="/paycalc/overview" label="On payroll" value={pm?.n ?? 0} sub={pm?.m ? mLong(pm.m) : 'no payroll yet'} />
          <Kpi href="/people?status=Active" label="Retention held" value={inr(held)} sub="active people" />
        </>}
      </div>
      <nav className="emp-tabs" id="tabs" aria-label="Employee dashboard sections">
        {TABS.map(([k, l]) => <Link key={k} href={`/people/overview?tab=${k}#tabs`} scroll={false} className={tab === k ? 'on' : ''}>{l}</Link>)}
      </nav>
      {sp.tab && !sp.q && !sp.emp && !sp.issue && <ScrollIntoView id="tabs" />}
      {tab === 'units' && <div className="dash-row even">
        <Card title="By business unit" sub="Active people" href="/people?status=Active">
          <HBars rows={bus.map((b) => ({ label: b, value: cnt((r) => r.bu === b || r.bu.includes(b)), href: `/people?status=Active&bu=${enc(b)}` })).filter((r) => r.value)} />
        </Card>
        <Card title="Work type by business unit" sub="Active people">
          <table className="ppl-t pc-plain"><thead><tr><th>Business unit</th>{WORK_TYPES.map((w) => <th key={w} className="rt">{w}</th>)}</tr></thead>
            <tbody>{bus.map((b) => ({ b, n: act.filter((r) => r.bu === b || r.bu.includes(b)) })).filter((x) => x.n.length).map(({ b, n }) => <tr key={b}><td><Link href={`/people?status=Active&bu=${enc(b)}`}>{b}</Link></td>{WORK_TYPES.map((w) => <td key={w} className="rt">{n.filter((r) => r.work_type === w).length || '–'}</td>)}</tr>)}</tbody></table>
        </Card>
      </div>}
      {tab === 'people' && <>
      <div id="find"><Card title="Find an employee" sub="Search by name, ID or email to see their payroll.">
        <div className="ppl-filters emp-search" style={{ margin: '0 0 12px' }}>
          <EmployeePicker people={all.map((r) => ({ sid: r.sid, name: r.name, sub: r.role || r.work_type }))} initial={emp ? `${emp.name} (${emp.sid})` : sp.q ?? ''} />
          {emp && fyList.length > 0 && <FyFilter emp={emp.sid} fys={fyList} value={efy} />}
          {(sp.q || sp.emp) && <Link className="btn ghost sm" href="/people/overview">Clear</Link>}
        </div>
      {(sp.q || sp.emp) && !found.length && <div className="muted" style={{ marginBottom: 14 }}>No employee matches “{sp.q}”.</div>}
      {found.length > 1 && <div className="emp-pick"><div className="muted small" style={{ margin: "0 0 6px" }}>{found.length} matches. Pick one.</div><ul className="dash-list">{found.map((r) => <li key={r.sid}><Link href={`/people/overview?emp=${r.sid}`}><span className="ppl-av">{initials(r.name)}</span><span><b>{r.name}</b> <small className="muted">{r.sid} · {r.role || r.work_type} · {r.bu}</small></span><span className="go">↗</span></Link></li>)}</ul></div>}
      {emp && <div className="emp-result">
        <div className="emp-head"><Link href={`/people/${emp.sid}`} className="ppl-who"><span className="ppl-av">{initials(emp.name)}</span><span><b>{emp.name}</b><small>{emp.sid} · {emp.role || emp.work_type} · {emp.bu} · {emp.status}</small></span></Link><Link href={`/people/${emp.sid}`} className="btn ghost sm">Open profile</Link></div>
        {!pay.length ? <div className="muted small">No payroll in the register for this person yet.</div> :
        <div className="pc-wrap"><table className="ppl-t pc-plain dash-tbl"><thead><tr><th>Month</th><th className="rt">Employer CTC</th><th className="rt">Gross payroll</th><th className="rt">TDS</th><th className="rt">Retention</th><th className="rt">Employer PF</th><th className="rt">Employee PF</th><th className="rt">Professional tax</th><th className="rt">Labour welfare fund</th><th className="rt">Other deductions</th><th className="rt">Bonus</th><th className="rt">Retention release</th><th className="rt">Net payable</th><th>Net payable month</th><th className="rt">Net payable released</th></tr></thead>
          <tbody>{pay.map((r) => <tr key={r.m}><td><b>{mLong(r.m)}</b></td><td className="rt">{R(r.ctc)}</td><td className="rt">{R(r.gross)}</td><td className="rt">{R(r.tds)}</td><td className="rt">{R(r.ret)}</td><td className="rt">{R(r.erpf)}</td><td className="rt">{R(r.epf)}</td><td className="rt">{R(r.pt)}</td><td className="rt">{R(r.lwf)}</td><td className="rt">{R(r.other)}</td><td className="rt">{R(r.bonus)}</td><td className="rt">{R(r.relret)}</td><td className="rt"><b>{R(r.net)}</b></td><td>{mLong(nextM(r.m))}</td>
            <td className="rt">{r.released > 0 ? <>{R(r.released)}{r.net - r.released > 1 && <small className="muted" style={{ display: 'block' }}>{R(r.net - r.released)} to map</small>}</> : <span className="muted small">Not mapped yet</span>}</td></tr>)}</tbody>
          <tfoot><tr><td><b>Total</b></td><td className="rt">{R(PT.ctc)}</td><td className="rt">{R(PT.gross)}</td><td className="rt">{R(PT.tds)}</td><td className="rt">{R(PT.ret)}</td><td className="rt">{R(PT.erpf)}</td><td className="rt">{R(PT.epf)}</td><td className="rt">{R(PT.pt)}</td><td className="rt">{R(PT.lwf)}</td><td className="rt">{R(PT.other)}</td><td className="rt">{R(PT.bonus)}</td><td className="rt">{R(PT.relret)}</td><td className="rt"><b>{R(PT.net)}</b></td><td /><td className="rt">{R(PT.released)}</td></tr></tfoot>
        </table></div>}
      </div>}
        {(sp.q || sp.emp) && <ScrollIntoView id="kpis" />}
      </Card></div>
      <div className="dash-row even">
        <Card title="By work type" sub="Active people">
          <Donut centre={String(act.length)} centreSub="active" slices={WORK_TYPES.map((w) => ({ label: w, value: cnt((r) => r.work_type === w), href: `/people?status=Active&wt=${w}` })).filter((s) => s.value)} />
        </Card>
        <Card title="Joined most recently">
          <ul className="dash-list">{joined.map((r) => <li key={r.sid}><Link href={`/people/${r.sid}`}><span className="ppl-av">{initials(r.name)}</span><span><b>{r.name}</b> <small className="muted">{r.role || r.work_type}</small></span><span className="go">{monthLabel(str(r, 'enrolment').slice(0, 7))}</span></Link></li>)}{!joined.length && <li className="muted small">No enrolment dates recorded.</li>}</ul>
        </Card>
      </div>
      </>}
      {tab === 'roles' && <Card title="Top roles" sub="Active people" href="/people?status=Active">
        <HBars rows={roles.map(([r, n]) => ({ label: r, value: n, href: r === 'No role' ? '/people?status=Active' : `/people?status=Active&role=${enc(r)}` }))} />
      </Card>}
      {tab === 'attention' && <div id="attention"><Card title="Records needing attention" sub="Active people. Click a line to see who.">
        <ul className="dash-list">{issues.map((a) => a.people.length
          ? <li key={a.key} className={open?.key === a.key ? 'on' : ''}><Link href={open?.key === a.key ? '/people/overview?tab=attention#tabs' : `/people/overview?issue=${a.key}#tabs`} scroll={false}><span className="n">{a.people.length}</span>{a.label}<span className="go">{open?.key === a.key ? '▾' : '↗'}</span></Link></li>
          : <li key={a.key}><span className="row-static"><span className="n ok">✓</span>{a.label}</span></li>)}</ul>
        {open && <div className="pc-wrap" style={{ marginTop: 12 }}><table className="ppl-t pc-plain"><thead><tr><th>Person</th><th>Role</th><th>Work type</th><th>Business unit</th><th>Detail</th></tr></thead>
          <tbody>{open.people.map((r) => <tr key={r.sid}><td><Link href={`/people/${r.sid}`} className="ppl-who"><span className="ppl-av">{initials(r.name)}</span><span><b>{r.name}</b><small>{r.sid}</small></span></Link></td><td>{r.role || '–'}</td><td>{r.work_type}</td><td>{r.bu}</td><td>{open.detail?.(r)}</td></tr>)}</tbody></table></div>}
      </Card></div>}
    </div>
  );
}
