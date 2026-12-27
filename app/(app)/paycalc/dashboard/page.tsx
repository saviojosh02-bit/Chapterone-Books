import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { GROUPS, MONTH_RE, monthName, monthShort, fmt, fmtS } from '@/lib/paycalc';
import { byProject, pct, sum, type AggRow } from '@/lib/paycalcAgg';
import Link from 'next/link';
import { allocLines, matrix, NO_LOC } from '@/lib/projects';
import AllocTable from '@/components/projects/AllocTable';

export const metadata = { title: 'Payroll dashboard · Chapterone Academy' };
export const dynamic = 'force-dynamic';
const STATUS = ['Approved', 'All', 'Draft', 'Hold', 'Declined'];

export default async function Dash({ searchParams }: { searchParams: Promise<{ month?: string; status?: string; tab?: string }> }) {
  const sp = await searchParams;
  await requireUser();
  const tabs = (t: string) => <div className="pc-tabs" style={{ display: 'flex', gap: 16, margin: '0 0 12px' }}>{[['', 'Overview'], ['locations', 'Work locations']].map(([k, l]) => <Link key={k} href={k ? `/paycalc/dashboard?tab=${k}` : '/paycalc/dashboard'} style={{ fontWeight: t === k ? 700 : 400, borderBottom: t === k ? '2px solid var(--deep)' : '2px solid transparent', paddingBottom: 4 }}>{l}</Link>)}</div>;
  if (sp.tab === 'locations') {
    const st = sp.status === 'All' ? 'All' : 'Approved';
    const [lines, locRows] = [await allocLines(st), await sql<{ loc: string; project: string }[]>`SELECT loc, project FROM pay_loc`];
    const pj = new Map(locRows.map((l) => [l.loc, l.project]));
    const lm = matrix(lines, (l) => l.loc || NO_LOC, (k) => pj.get(k) ?? '');
    return (
      <div className="pc-page">
        <div className="page-head"><div><h1>Payroll dashboard</h1><p>Where each person&apos;s pay is allocated: every work location by month, and the project it belongs to.</p></div></div>
        {tabs('locations')}
        <form method="get" className="ppl-filters"><input type="hidden" name="tab" value="locations" /><select name="status" defaultValue={st}><option value="Approved">Approved rows</option><option value="All">All statuses</option></select><button className="btn ghost sm" type="submit">Apply</button></form>
        <div className="card"><AllocTable m={lm} first="Work location" empty="No allocation recorded." />
          <p className="small muted" style={{ marginBottom: 0 }}>† includes an equal split across the areas listed for one amount. Locations linked to a project also appear on the Projects page. April to June are kept as Connectadot totals with the staff named on each line.</p></div>
      </div>
    );
  }
  const all = await sql<AggRow[]>`SELECT month, sid, grp, status, data FROM pay_calc ORDER BY month, sid`;
  const months = [...new Set(all.map((r) => r.month))].sort();
  const openM = (await sql<{ month: string }[]>`SELECT month FROM pay_month WHERE state = 'Open' LIMIT 1`)[0]?.month;
  const month = sp.month && MONTH_RE.test(sp.month) && months.includes(sp.month) ? sp.month : months.filter((m) => m !== openM).pop() ?? months[months.length - 1] ?? '';
  const status = STATUS.includes(sp.status ?? '') ? sp.status! : 'Approved';
  const ok = (r: AggRow) => status === 'All' || r.status === status;
  const rows = all.filter(ok);
  const cur = rows.filter((r) => r.month === month);
  const T = sum(cur);
  const locs = await sql<{ loc: string; project: string }[]>`SELECT loc, project FROM pay_loc`;
  const bp = byProject(cur, locs);
  const trend = months.map((m) => ({ m, t: sum(rows.filter((r) => r.month === m)) }));
  const maxV = Math.max(1, ...trend.map((x) => Math.max(x.t.ctc, x.t.gross)));
  const unmapped = locs.filter((l) => !l.project).length;
  const KPI = (label: string, v: string, sub?: string) => <div className="ppl-stat"><span>{label}</span><b>{v}</b>{sub && <small>{sub}</small>}</div>;
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Payroll dashboard</h1><p>Employer cost, gross payroll, work allocation and leakage, by vertical and by month.</p></div></div>
      {tabs('')}
      <form method="get" className="ppl-filters">
        <select name="month" defaultValue={month}>{months.slice().reverse().map((m) => <option key={m} value={m}>{monthName(m)}{m === openM ? ' (open)' : ''}</option>)}</select>
        <select name="status" defaultValue={status}>{STATUS.map((s) => <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>)}</select>
        <button className="btn ghost sm" type="submit">Apply</button>
      </form>
      <div className="ppl-stats">
        {KPI('Total employer CTC', '₹' + fmt(T.ctc), `${T.heads} people · ${monthName(month)}`)}
        {KPI('Gross payroll', '₹' + fmt(T.gross))}
        {KPI('Work allocation', '₹' + fmt(T.alloc), 'mapped to projects below')}
        {KPI('Leakage', '₹' + fmtS(T.leak))}
        {KPI('Leakage %', pct(T.leak, T.ctc).toFixed(1) + '%', 'leakage ÷ employer CTC')}
      </div>
      <div className="card">
        <h3 style={{ margin: '0 0 12px' }}>By vertical · {monthName(month)}</h3>
        <div className="pc-wrap"><table className="ppl-t pc-plain">
          <thead><tr><th>Vertical</th><th className="rt">Headcount</th><th className="rt">Total hours</th><th className="rt">Batch hours</th><th className="rt">Demo classes</th><th className="rt">Half-pay hours</th><th className="rt">Employer CTC</th><th className="rt">Gross payroll</th><th className="rt">Work allocation</th><th className="rt">Leakage</th><th className="rt">Leakage %</th></tr></thead>
          <tbody>
            {GROUPS.map((g) => { const t = sum(cur.filter((r) => r.grp === g)); return (
              <tr key={g}><td><b>{g}</b></td><td className="rt">{fmt(t.heads)}</td><td className="rt">{fmt(t.hours)}</td><td className="rt">{fmt(t.batch)}</td><td className="rt">{fmt(t.demo)}</td><td className="rt">{fmt(t.half)}</td><td className="rt">{fmt(t.ctc)}</td><td className="rt">{fmt(t.gross)}</td><td className="rt">{fmt(t.alloc)}</td><td className="rt">{fmtS(t.leak) === '0' ? '–' : fmtS(t.leak)}</td><td className="rt">{t.ctc ? pct(t.leak, t.ctc).toFixed(1) + '%' : '–'}</td></tr>); })}
          </tbody>
          <tfoot><tr><td><b>All verticals</b></td><td className="rt">{fmt(T.heads)}</td><td className="rt">{fmt(T.hours)}</td><td className="rt">{fmt(T.batch)}</td><td className="rt">{fmt(T.demo)}</td><td className="rt">{fmt(T.half)}</td><td className="rt">{fmt(T.ctc)}</td><td className="rt">{fmt(T.gross)}</td><td className="rt">{fmt(T.alloc)}</td><td className="rt">{fmtS(T.leak)}</td><td className="rt">{pct(T.leak, T.ctc).toFixed(1)}%</td></tr></tfoot>
        </table></div>
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <h3 style={{ margin: '0 0 4px' }}>Month by month</h3>
        <p className="small muted" style={{ margin: '0 0 12px' }}>{status === 'All' ? 'All statuses' : status + ' rows only'}. Months before July were loaded as vertical totals.</p>
        <svg viewBox={`0 0 ${trend.length * 76 + 20} 150`} className="pc-chart" role="img" aria-label="Employer CTC, gross payroll and leakage by month">
          {trend.map((x, i) => { const bx = 14 + i * 76, h = (v: number) => Math.max(0, (v / maxV) * 104);
            return <g key={x.m}>
              <rect x={bx} y={112 - h(x.t.ctc)} width={20} height={h(x.t.ctc)} rx={3} fill="#1F2F6B" />
              <rect x={bx + 23} y={112 - h(x.t.gross)} width={20} height={h(x.t.gross)} rx={3} fill="#8FA2DD" />
              <rect x={bx + 46} y={112 - h(Math.max(0, x.t.leak))} width={14} height={h(Math.max(0, x.t.leak))} rx={3} fill="#E8A33D" />
              <text x={bx + 30} y={130} textAnchor="middle" fontSize="10" fill="#6B7280">{monthShort(x.m)}</text>
            </g>; })}
        </svg>
        <div className="pc-legend"><span><i style={{ background: '#1F2F6B' }} />Employer CTC</span><span><i style={{ background: '#8FA2DD' }} />Gross payroll</span><span><i style={{ background: '#E8A33D' }} />Leakage</span></div>
        <div className="pc-wrap"><table className="ppl-t pc-plain">
          <thead><tr><th>Month</th><th className="rt">Headcount</th><th className="rt">Employer CTC</th><th className="rt">Gross payroll</th><th className="rt">Work allocation</th><th className="rt">Leakage</th><th className="rt">Leakage %</th></tr></thead>
          <tbody>{trend.slice().reverse().map(({ m, t }) => <tr key={m}><td><b>{monthName(m)}</b>{m === openM && <span className="pc-pill open" style={{ marginLeft: 8 }}>Open</span>}</td><td className="rt">{fmt(t.heads)}</td><td className="rt">{fmt(t.ctc)}</td><td className="rt">{fmt(t.gross)}</td><td className="rt">{fmt(t.alloc)}</td><td className="rt">{fmtS(t.leak) === '0' ? '–' : fmtS(t.leak)}</td><td className="rt">{t.ctc ? pct(t.leak, t.ctc).toFixed(1) + '%' : '–'}</td></tr>)}</tbody>
        </table></div>
      </div>
      <div className="ppl-cols" style={{ marginTop: 14 }}>
        <div className="card ppl-box"><h3>Work allocation by project · {monthName(month)}</h3>
          {bp.projects.length === 0 ? <p className="muted">No allocation recorded.</p> : <table className="ppl-t pc-plain"><tbody>{bp.projects.map(([p, v]) => <tr key={p}><td>{p}</td><td className="rt">{fmt(v)}</td><td className="r muted">{pct(v, T.alloc).toFixed(0)}%</td></tr>)}</tbody></table>}
          {unmapped > 0 && <p className="small muted" style={{ marginBottom: 0 }}>{unmapped} work location{unmapped === 1 ? ' is' : 's are'} not mapped to a project yet. Map them on the Setup page.</p>}
        </div>
        <div className="card ppl-box"><h3>By work location · {monthName(month)}</h3>
          {bp.locations.length === 0 ? <p className="muted">No allocation recorded.</p> : <table className="ppl-t pc-plain"><tbody>{bp.locations.map(([l, v, p]) => <tr key={l}><td>{l}{p && <small className="muted"> → {p}</small>}</td><td className="rt">{fmt(v)}</td></tr>)}</tbody></table>}
        </div>
      </div>
    </div>
  );
}
