import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { monthName, monthShort, fmt } from '@/lib/paycalc';
import { byProject, type AggRow } from '@/lib/paycalcAgg';
import { Card, Columns, Donut, HBars, Kpi } from '@/components/dash/Dash';
import FilterForm from '@/components/FilterForm';

export const metadata = { title: 'Overview · People · Chapterone Academy' };
export const dynamic = 'force-dynamic';

const L = (n: number) => '₹' + fmt(Math.round(n));
const QS: Record<string, string[]> = { Q1: ['04', '05', '06'], Q2: ['07', '08', '09'], Q3: ['10', '11', '12'], Q4: ['01', '02', '03'] };
const QNAME: Record<string, string> = { Q1: 'Q1 · Apr–Jun', Q2: 'Q2 · Jul–Sep', Q3: 'Q3 · Oct–Dec', Q4: 'Q4 · Jan–Mar' };
/** FY26-27 runs Apr 2026 to Mar 2027. */
const fyMonths = (fy: string) => { const y = 2000 + Number(fy.slice(2, 4)); return [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3].map((m) => `${m >= 4 ? y : y + 1}-${String(m).padStart(2, '0')}`); };
const nextM = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };
const curFy = () => { const d = new Date(Date.now() + 5.5 * 3600e3); const y = d.getUTCFullYear(), s = d.getUTCMonth() + 1 >= 4 ? y : y - 1; return `FY${String(s % 100).padStart(2, '0')}-${String((s + 1) % 100).padStart(2, '0')}`; };
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const mName = (m: string) => MN[Number(m.slice(5)) - 1];
const fyLabel = (fy: string) => `FY ${2000 + Number(fy.slice(2, 4))}-${2000 + Number(fy.slice(5, 7))}`;
const BU: Record<string, string> = { 'Connectadot Learning': 'Connectadot', 'Artico The School': 'Artico', 'Clef Music Learning': 'Clefverse', Pitone: 'Pitone', 'Chapterone Academy': 'Chapterone' };

type Sum = { m: string; heads: number; ctc: number; gross: number; tds: number; ret: number; epf: number; erpf: number; other: number; pt: number; lwf: number; bonus: number; relret: number; net: number };
const num = (k: string) => sql`COALESCE((data->>${k})::numeric, 0)`;
/** Employer CTC: the stored figure, or gross plus employer PF where an older register row has none. */
const ctc = sql`CASE WHEN COALESCE((data->>'ctc')::numeric, 0) > 0 THEN (data->>'ctc')::numeric ELSE COALESCE((data->>'gross')::numeric, 0) + COALESCE((data->>'erpf')::numeric, 0) END`;
const lakh = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} L` : '₹' + fmt(Math.round(n)));

export default async function Overview({ searchParams }: { searchParams: Promise<{ fy?: string; m?: string; q?: string; v?: string; tfy?: string; tm?: string; tq?: string; tv?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const cur = curFy();
  const cy = Number(cur.slice(2, 4)), mkFy = (y: number) => `FY${String(y % 100).padStart(2, '0')}-${String((y + 1) % 100).padStart(2, '0')}`;
  const fys = [...new Set([...(await sql<{ fy: string }[]>`SELECT DISTINCT fy FROM fin_payslip`).map((r) => r.fy), mkFy(cy - 1), cur, mkFy(cy + 1)])].sort().reverse();
  // Two independent sets of filters: the top ones drive the cards and charts, the ones inside the table card drive the table only.
  const VERTS = Object.values(BU);
  const REG = Object.fromEntries(Object.entries(BU).map(([reg, disp]) => [disp, reg]));
  const period = (rfy?: string, rm?: string, rq?: string, rv?: string) => {
    const fy = fys.includes(rfy ?? '') ? rfy! : cur;
    const fm = fyMonths(fy);
    const mSel = /^(0[1-9]|1[0-2])$/.test(rm ?? '') ? rm! : '';
    const qSel = !mSel && QS[rq ?? ''] ? rq! : '';
    const pm = mSel ? fm.filter((m) => m.slice(5) === mSel) : qSel ? fm.filter((m) => QS[qSel].includes(m.slice(5))) : fm;
    const vSel = VERTS.includes(rv ?? '') ? rv! : '';
    const plabel = `${fyLabel(fy)}${mSel ? ' · ' + MN[Number(mSel) - 1] : qSel ? ' · ' + QNAME[qSel] : ''}${vSel ? ' · ' + vSel : ''}`;
    return { fy, mSel, qSel, pm, vSel, plabel };
  };
  // With no filter in the address, open on the newest month that has payroll. Choosing "All months" sends an empty month, which keeps the whole year.
  const latest = (await sql<{ fy: string; m: string }[]>`SELECT fy, m FROM fin_payslip WHERE COALESCE(data->>'appr', '') <> 'Draft' ORDER BY m DESC LIMIT 1`)[0];
  const dflt = !!latest && sp.fy === undefined && sp.m === undefined && sp.q === undefined;
  const top = period(dflt ? latest.fy : sp.fy, dflt ? latest.m.slice(5) : sp.m, sp.q, sp.v);
  const tb = period(sp.tfy, sp.tm, sp.tq, sp.tv);
  const { fy, mSel, qSel, pm, vSel, plabel } = top;
  const vq = (v: string) => (v ? sql`AND data->>'bu' = ${REG[v]}` : sql``);

  // Everything below comes from the payroll register (fin_payslip). Draft rows are not counted.
  const monthly = (fy: string, v: string) => sql<Sum[]>`
    SELECT m, count(DISTINCT sid)::int AS heads, sum(${ctc})::float AS ctc, sum(${num('gross')})::float AS gross, sum(${num('tds')})::float AS tds,
      sum(${num('ret')})::float AS ret, sum(${num('epf')})::float AS epf, sum(${num('erpf')})::float AS erpf,
      sum(${num('oded')} + ${num('oc')})::float AS other, sum(${num('pt')})::float AS pt, sum(${num('lwf')})::float AS lwf, sum(${num('allow')})::float AS bonus, sum(${num('rel')})::float AS relret, sum(${num('net')})::float AS net
    FROM fin_payslip WHERE fy = ${fy} AND COALESCE(data->>'appr', '') <> 'Draft' ${vq(v)} GROUP BY m ORDER BY m`;
  const byMonth = await monthly(fy, vSel);
  const tByMonth = await monthly(tb.fy, tb.vSel);
  const tHave = tByMonth.filter((r) => tb.pm.includes(r.m));
  const have = byMonth.filter((r) => pm.includes(r.m));
  const sumOf = (rows: Sum[]) => rows.reduce((t, r) => ({ ctc: t.ctc + r.ctc, gross: t.gross + r.gross, tds: t.tds + r.tds, ret: t.ret + r.ret, epf: t.epf + r.epf, erpf: t.erpf + r.erpf, other: t.other + r.other, pt: t.pt + r.pt, lwf: t.lwf + r.lwf, bonus: t.bonus + r.bonus, relret: t.relret + r.relret, net: t.net + r.net }), { ctc: 0, gross: 0, tds: 0, ret: 0, epf: 0, erpf: 0, other: 0, pt: 0, lwf: 0, bonus: 0, relret: 0, net: 0 });
  const T = sumOf(have);
  const tT = sumOf(tHave);
  // Net payable released = bank payments mapped to the payslip + salary advance allocated to that person and month
  // (an advance is paid early, so its cash leaves the bank in another month, but it still settles that month's net payable).
  // Never more than the payslip's net.
  const released = (fy: string, v: string) => sql<{ m: string; amt: number }[]>`
    WITH ap AS (SELECT x.pid, sum(COALESCE((k.data->'pamt'->>x.pid)::numeric, 0)) a, bool_or(k.data->'pamt'->>x.pid IS NULL) nopamt
      FROM fin_bank_map k, jsonb_array_elements_text(k.data->'pay') x(pid) WHERE k.data->>'cls' = 'pay' GROUP BY x.pid),
    av AS (SELECT k.data->>'sid' sid, e->>'m' m, sum((e->>'amt')::numeric) a
      FROM fin_bank_map k, jsonb_array_elements(COALESCE(k.data->'advm', '[]'::jsonb)) e WHERE k.data->>'cls' = 'adv' GROUP BY 1, 2)
    SELECT p.m, sum(LEAST(COALESCE((p.data->>'net')::numeric, 0),
      CASE WHEN ap.nopamt THEN COALESCE((p.data->>'net')::numeric, 0) ELSE COALESCE(ap.a, 0) + COALESCE(av.a, 0) END))::float AS amt
    FROM fin_payslip p LEFT JOIN ap ON ap.pid = p.id LEFT JOIN av ON av.sid = p.sid AND av.m = p.m
    WHERE p.fy = ${fy} AND COALESCE(p.data->>'appr', '') <> 'Draft' ${v ? sql`AND p.data->>'bu' = ${REG[v]}` : sql``} GROUP BY p.m`;
  const tRel = new Map((await released(tb.fy, tb.vSel)).map((r) => [r.m, r.amt]));
  const headsOf = async (fy: string, pm: string[], v: string) => (await sql<{ heads: number }[]>`SELECT count(DISTINCT sid)::int AS heads FROM fin_payslip WHERE fy = ${fy} AND m = ANY(${pm}) AND COALESCE(data->>'appr', '') <> 'Draft' ${vq(v)}`)[0].heads;
  const heads = await headsOf(fy, pm, vSel);
  const tHeads = await headsOf(tb.fy, tb.pm, tb.vSel);
  const buRows = await sql<{ bu: string; ctc: number; n: number }[]>`SELECT COALESCE(data->>'bu', '') AS bu, sum(${ctc})::float AS ctc, count(DISTINCT sid)::int AS n FROM fin_payslip WHERE fy = ${fy} AND m = ANY(${pm}) AND COALESCE(data->>'appr', '') <> 'Draft' ${vq(vSel)} GROUP BY 1 ORDER BY 2 DESC`;
  const [{ active }] = await sql<{ active: number }[]>`SELECT count(*)::int AS active FROM fin_employee WHERE status = 'Active' ${vSel ? sql`AND bu ILIKE ${'%' + vSel + '%'}` : sql``}`;
  const ded = T.tds + T.ret + T.epf + T.other + T.pt + T.lwf;
  const last = have[have.length - 1];
  const last_m = last?.m;
  const q = (o: Record<string, string>) => `/paycalc/overview?${new URLSearchParams({ fy, m: mSel, q: qSel, v: vSel, tfy: sp.tfy ?? '', tm: sp.tm ?? '', tq: sp.tq ?? '', tv: sp.tv ?? '', ...o }).toString()}`;
  const rel = !have.length ? '' : have.length === 1 ? mName(nextM(have[0].m)) : `${mName(nextM(have[0].m))} to ${mName(nextM(last.m))}`;

  // Work allocation comes from the payroll calculation rows; only work locations linked to a project are shown.
  const vSids = vSel ? new Set((await sql<{ sid: string }[]>`SELECT DISTINCT sid FROM fin_payslip WHERE fy = ${fy} AND m = ANY(${pm}) AND COALESCE(data->>'appr', '') <> 'Draft' ${vq(vSel)}`).map((r) => r.sid)) : null;
  const calc = (await sql<AggRow[]>`SELECT month, sid, grp, status, data FROM pay_calc WHERE status = 'Approved' AND month = ANY(${pm}) ORDER BY month, sid`).filter((r) => !vSids || vSids.has(r.sid));
  const locs = await sql<{ loc: string; project: string }[]>`SELECT loc, project FROM pay_loc WHERE project <> ''`;
  const mapped = new Map(locs.map((l) => [l.loc, l.project]));
  const bp = byProject(calc, locs).projects.filter(([n]) => n !== 'Unmapped location' && n !== 'No location entered');
  const projects = new Set((await sql<{ name: string }[]>`SELECT name FROM project`).map((x) => x.name));
  const calcM = [...new Set(calc.map((r) => r.month))].sort().pop();
  const ft = await sql<{ sid: string; name: string }[]>`SELECT sid, name FROM fin_employee WHERE status = 'Active' AND (work_type = 'Employee' OR role ILIKE 'full time%') ORDER BY sid`;
  const allocated = new Set(calc.filter((r) => r.month === calcM && ((r.data.alloc ?? []) as { loc?: string; amt?: number }[]).some((a) => a.loc && mapped.has(a.loc) && Number(a.amt) > 0)).map((r) => r.sid));
  const inCalc = new Set(calc.filter((r) => r.month === calcM).map((r) => r.sid));
  const noWork = ft.filter((e) => calcM && inCalc.has(e.sid) && !allocated.has(e.sid));

  const Tile = ({ label, value, sub, href }: { label: string; value: string | number; sub?: string; href: string }) => <Kpi href={href} label={label} value={value} sub={sub} />;
  const Filters = ({ scope }: { scope: 'top' | 'tbl' }) => {
    const t = scope === 'tbl', c = t ? tb : top, k = (n: string) => (t ? 't' + n : n);
    // The other bar's choices ride along, including an empty "All", so changing one bar never resets the other.
    const other: [string, string | undefined][] = t ? [['fy', sp.fy ?? top.fy], ['m', sp.m ?? top.mSel], ['q', sp.q ?? top.qSel], ['v', sp.v ?? top.vSel]] : [['tfy', sp.tfy], ['tm', sp.tm], ['tq', sp.tq], ['tv', sp.tv]];
    return (
      <FilterForm className="ppl-filters">
        {other.map(([n, v]) => v !== undefined ? <input key={n} type="hidden" name={n} value={v} /> : null)}
        <select name={k('fy')} defaultValue={c.fy} aria-label="Financial year">{fys.map((f) => <option key={f} value={f}>{fyLabel(f)}</option>)}</select>
        <select name={k('m')} defaultValue={c.mSel} aria-label="Month"><option value="">All months</option>{[4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3].map((n) => <option key={n} value={String(n).padStart(2, '0')}>{MN[n - 1]}</option>)}</select>
        <select name={k('q')} defaultValue={c.qSel} aria-label="Quarter"><option value="">All quarters</option>{Object.keys(QS).map((x) => <option key={x} value={x}>{QNAME[x]}</option>)}</select>
        <select name={k('v')} defaultValue={c.vSel} aria-label="Vertical"><option value="">All verticals</option>{VERTS.map((x) => <option key={x} value={x}>{x}</option>)}</select>
      </FilterForm>
    );
  };
  const R = (n: number) => fmt(Math.round(n));
  const tableCard = (
    <Card title="Payroll by month" className="dash-tblcard">
        <div style={{ margin: '0 0 12px' }}><Filters scope="tbl" /></div>
        {!tHave.length && <div className="muted small" style={{ margin: '0 0 10px' }}>No payroll in the register for {tb.plabel}.</div>}
        <div className="pc-wrap"><table className="ppl-t pc-plain dash-tbl click-tbl">
          <thead><tr><th>Month</th><th className="rt">Headcount</th><th className="rt">Employer CTC</th><th className="rt">Gross payroll</th><th className="rt">TDS</th><th className="rt">Retention</th><th className="rt">Employer PF</th><th className="rt">Employee PF</th><th className="rt">Professional tax</th><th className="rt">Labour welfare fund</th><th className="rt">Other deductions</th><th className="rt">Bonus</th><th className="rt">Retention release</th><th className="rt">Net payable</th><th>Net payable month</th><th className="rt">Net payable released</th></tr></thead>
          <tbody>{tHave.map((r) => { const ra = tRel.get(r.m) ?? 0; const h = `/paycalc/overview/${r.m}`; const C = ({ children, cls }: { children: React.ReactNode; cls?: string }) => <td className={cls}><Link href={h}>{children}</Link></td>; return (
            <tr key={r.m} className="click">
              <C><b>{mName(r.m)}</b></C><C cls="rt">{r.heads}</C><C cls="rt">{R(r.ctc)}</C><C cls="rt">{R(r.gross)}</C>
              <C cls="rt">{R(r.tds)}</C><C cls="rt">{R(r.ret)}</C><C cls="rt">{R(r.erpf)}</C><C cls="rt">{R(r.epf)}</C>
              <C cls="rt">{R(r.pt)}</C><C cls="rt">{R(r.lwf)}</C><C cls="rt">{R(r.other)}</C><C cls="rt">{R(r.bonus)}</C><C cls="rt">{R(r.relret)}</C><C cls="rt"><b>{R(r.net)}</b></C><C>{mName(nextM(r.m))}</C>
              <C cls="rt">{ra > 0 ? <>{R(ra)}{r.net - ra > 1 && <small className="muted" style={{ display: 'block' }}>{R(r.net - ra)} to map</small>}</> : <span className="muted small">Not mapped yet</span>}</C>
            </tr>); })}</tbody>
          <tfoot>{(() => { const h = `/paycalc/overview/all?ms=${tHave.map((r) => r.m).join(',')}`; const C = ({ children, cls }: { children?: React.ReactNode; cls?: string }) => <td className={cls}><Link href={h}>{children}</Link></td>; return (
            <tr className="click"><C><b>Total</b></C><C cls="rt">{tHeads}</C><C cls="rt">{R(tT.ctc)}</C><C cls="rt">{R(tT.gross)}</C><C cls="rt">{R(tT.tds)}</C><C cls="rt">{R(tT.ret)}</C><C cls="rt">{R(tT.erpf)}</C><C cls="rt">{R(tT.epf)}</C><C cls="rt">{R(tT.pt)}</C><C cls="rt">{R(tT.lwf)}</C><C cls="rt">{R(tT.other)}</C><C cls="rt">{R(tT.bonus)}</C><C cls="rt">{R(tT.relret)}</C><C cls="rt"><b>{R(tT.net)}</b></C><C />
              <C cls="rt">{R(tHave.reduce((t, r) => t + (tRel.get(r.m) ?? 0), 0))}</C></tr>); })()}</tfoot>
        </table></div>
      </Card>
  );
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Overview</h1></div><Filters scope="top" /></div>
      {!have.length ? <><div className="card muted" style={{ marginBottom: 14 }}>The payroll register has no payroll for {plabel} yet.</div>{tableCard}</> : <>
      <div className="kp-grid">
        {([
          { k: 'net', label: 'Net payable', value: L(T.net), sub: `Net payable month: ${rel}`, series: have.map((r) => r.net), href: '/payroll', hero: true },
          { k: 'ctc', label: 'Employer CTC', value: L(T.ctc), sub: 'Gross payroll plus employer PF', series: have.map((r) => r.ctc), href: '/payroll' },
          { k: 'gross', label: 'Gross payroll', value: L(T.gross), sub: `Deductions ${L(ded)}`, series: have.map((r) => r.gross), href: '/payroll' },
          { k: 'heads', label: 'Active employees', value: String(active), sub: `${heads} paid in this period`, series: have.map((r) => r.heads), href: '/people?status=Active' },
        ] as { k: string; label: string; value: string; sub: string; series: number[]; href: string; hero?: boolean }[]).map((c) => {
          const n = c.series.length, last = c.series[n - 1], prev = c.series[n - 2], d = n > 1 && prev ? ((last - prev) / prev) * 100 : null;
          // The little bars always show the whole year (for the chosen vertical); the months in the chosen period are lit.
          const all = byMonth.map((r) => ({ m: r.m, v: Number((r as unknown as Record<string, number>)[c.k === 'heads' ? 'heads' : c.k]) || 0 })), mx = Math.max(1, ...all.map((x) => x.v));
          return (
            <Link key={c.k} href={c.href} className={`kp${c.hero ? ' hero' : ''}`}>
              <div className="kp-top"><span>{c.label}</span><i aria-hidden>↗</i></div>
              <b>{c.value}</b>
              <div className="kp-mid">{d != null && <em className={d >= 0 ? 'up' : 'dn'}>{d >= 0 ? '▲' : '▼'} {Math.abs(d).toFixed(1)}%</em>}<small>{c.sub}</small></div>
              <div className="kp-bars" aria-hidden>{all.map((x) => <u key={x.m} style={{ height: `${Math.max(6, (x.v / mx) * 100)}%` }} className={x.m === last_m ? 'on' : pm.includes(x.m) ? 'mid' : ''} />)}</div>
            </Link>
          );
        })}
      </div>
      <div className="muted small" style={{ margin: '-4px 0 12px' }}>{plabel}</div>

      {tableCard}
      <div className="dash-row">
        <Card title="Cost and pay by month" href="/payroll">
          <Columns aName="Employer CTC" bName="Net payable" pts={have.map((r) => ({ key: r.m, label: monthShort(r.m).split(' ')[0], a: r.ctc, b: r.net, href: q({ m: r.m.slice(5), q: '' }), on: pm.length === 1 && pm[0] === r.m }))} />
        </Card>
        <Card title="Where the gross goes" sub={plabel}>
          <Donut centre={lakh(T.gross)} centreSub="gross payroll" slices={[
            { label: 'Net payable', value: Math.round(T.net), href: '/payroll' }, { label: 'TDS', value: Math.round(T.tds), href: '/payroll' },
            { label: 'Retention', value: Math.round(T.ret), href: '/payroll' }, { label: 'Employee PF', value: Math.round(T.epf), href: '/payroll' },
            { label: 'Other deductions', value: Math.round(T.other + T.pt + T.lwf), href: '/payroll' }].filter((s) => s.value > 0)} />
        </Card>
      </div>

      <div className="dash-row even">
        <Card title="Employer CTC by business unit" sub={plabel} href="/payroll">
          <HBars rows={buRows.filter((b) => b.ctc > 0).map((b) => ({ label: BU[b.bu] ?? (b.bu || 'Other'), value: b.ctc, text: L(b.ctc), sub: `${b.n} people`, href: BU[b.bu] ? `/people?status=Active&bu=${encodeURIComponent(BU[b.bu])}` : '/people' }))} />
        </Card>
        <Card title="Work allocation" href="/paycalc/dashboard?tab=locations">
          <HBars rows={bp.map(([n, v]) => ({ label: n, value: v, text: L(v), href: projects.has(n) && user.role === 'admin' ? `/projects/${encodeURIComponent(n)}` : '/paycalc/dashboard?tab=locations' }))} empty="No work allocated to a mapped location in this period." />
        </Card>
      </div>

</>}
    </div>
  );
}
