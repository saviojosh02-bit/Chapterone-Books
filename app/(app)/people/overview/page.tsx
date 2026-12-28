import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { BUSINESS_UNITS, WORK_TYPES, inr, initials, monthLabel } from '@/lib/people';
import { Card, Donut, HBars, Kpi } from '@/components/dash/Dash';

export const metadata = { title: 'Employee dashboard · Chapterone Academy' };
export const dynamic = 'force-dynamic';

type Row = { sid: string; name: string; status: string; work_type: string; role: string; bu: string; data: Record<string, unknown>; held: number; last_m: string | null };
const enc = encodeURIComponent;

export default async function EmpDash() {
  await requireUser();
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
  const issues: { n: number; label: string; href: string }[] = [
    { n: resigning.length, label: 'resigning', href: '/people?status=Active' },
    { n: expiring.length, label: 'contracts expiring in the next 60 days', href: '/people?status=Active' },
    { n: expired.length, label: 'contracts already past expiry', href: '/people?status=Active' },
    { n: noBank.length, label: 'with no bank account on file', href: '/people?status=Active' },
    { n: noEmail.length, label: 'with no email', href: '/people?status=Active' },
    { n: noMobile.length, label: 'with no mobile number', href: '/people?status=Active' },
  ];
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Employee dashboard</h1><p>Who is on the team, where they work and what their records are missing. Every number opens the matching list.</p></div></div>
      <div className="dash-kpis">
        <Kpi tone="blue" href="/people?status=Active" label="Active people" value={act.length} sub={`${all.length - act.length} inactive`} />
        {WORK_TYPES.map((w) => <Kpi key={w} href={`/people?status=Active&wt=${w}`} label={w === 'Partner' ? 'Partners' : w + 's'} value={cnt((r) => r.work_type === w)} sub="active" />)}
        <Kpi href="/people?status=Inactive" label="Inactive" value={all.length - act.length} sub="past team members" />
        <Kpi href="/people?status=Active" label="Retention held" value={inr(held)} sub="active people" />
      </div>
      <div className="dash-row even">
        <Card title="By business unit" sub="Active people" href="/people?status=Active">
          <HBars rows={bus.map((b) => ({ label: b, value: cnt((r) => r.bu === b || r.bu.includes(b)), href: `/people?status=Active&bu=${enc(b)}` })).filter((r) => r.value)} />
        </Card>
        <Card title="By work type" sub="Active people">
          <Donut centre={String(act.length)} centreSub="active" slices={WORK_TYPES.map((w) => ({ label: w, value: cnt((r) => r.work_type === w), href: `/people?status=Active&wt=${w}` })).filter((s) => s.value)} />
        </Card>
      </div>
      <div className="dash-row even">
        <Card title="Top roles" sub="Active people" href="/people?status=Active">
          <HBars rows={roles.map(([r, n]) => ({ label: r, value: n, href: r === 'No role' ? '/people?status=Active' : `/people?status=Active&role=${enc(r)}` }))} />
        </Card>
        <Card title="Joined most recently">
          <ul className="dash-list">{joined.map((r) => <li key={r.sid}><Link href={`/people/${r.sid}`}><span className="ppl-av">{initials(r.name)}</span><span><b>{r.name}</b> <small className="muted">{r.role || r.work_type}</small></span><span className="go">{monthLabel(str(r, 'enrolment').slice(0, 7))}</span></Link></li>)}{!joined.length && <li className="muted small">No enrolment dates recorded.</li>}</ul>
        </Card>
      </div>
      <Card title="Records needing attention" sub="Active people">
        <ul className="dash-list">{issues.map((a) => <li key={a.label}><Link href={a.href}><span className={`n${a.n ? '' : ' ok'}`}>{a.n || '✓'}</span>{a.label}<span className="go">↗</span></Link></li>)}</ul>
      </Card>
    </div>
  );
}
