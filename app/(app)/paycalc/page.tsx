import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { GROUPS, MONTH_RE, monthName, nextMonth, ratesFor } from '@/lib/paycalc';
import { allRates, type CalcRow } from '@/lib/paycalcDb';
import CalcGrid from '@/components/paycalc/CalcGrid';
import MonthActions from '@/components/paycalc/MonthActions';

export const metadata = { title: 'Payroll calculation · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function Calc({ searchParams }: { searchParams: Promise<{ month?: string; grp?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser(); const admin = user.role === 'admin';
  const months = await sql<{ month: string; state: 'Open' | 'Closed' }[]>`SELECT month, state FROM pay_month ORDER BY month DESC`;
  const open = months.find((m) => m.state === 'Open');
  const latest = months[0]?.month;
  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : open?.month ?? (latest ? nextMonth(latest) : '2026-12');
  const state = months.find((m) => m.month === month)?.state ?? null;
  const rows = state ? await sql<CalcRow[]>`SELECT month, sid, grp, status, paid, data FROM pay_calc WHERE month = ${month} AND sid NOT LIKE 'GRP:%' ORDER BY sid` : [];
  const summaryOnly = state && rows.length === 0;
  const counts = Object.fromEntries(GROUPS.map((g) => [g, rows.filter((r) => r.grp === g).length]));
  const grp = (GROUPS as readonly string[]).includes(sp.grp ?? '') ? sp.grp! : GROUPS.find((g) => counts[g]) ?? GROUPS[0];
  const rates = await allRates();
  const locs = await sql<{ loc: string; project: string }[]>`SELECT loc, project FROM pay_loc ORDER BY loc`;
  const here = new Set(rows.filter((r) => r.grp === grp).map((r) => r.sid));
  const emps = state === 'Open' && admin ? await sql<{ sid: string; name: string; bu: string }[]>`SELECT sid, name, bu FROM fin_employee WHERE status = 'Active' ORDER BY name` : [];
  const addable = emps.filter((e) => !here.has(e.sid) && (e.bu === grp || (e.bu === 'Connectadot + Artico' && (grp === 'Connectadot' || grp === 'Artico')))).map(({ sid, name }) => ({ sid, name }));
  const roles = [...new Set((await sql<{ role: string }[]>`SELECT DISTINCT role FROM fin_employee WHERE role <> '' ORDER BY role`).map((r) => r.role))];
  const drafts = rows.filter((r) => r.status === 'Draft').length;
  const href = (o: Record<string, string>) => '/paycalc?' + new URLSearchParams({ month, grp, ...o }).toString();
  const picker = [...new Set([...months.map((m) => m.month), month])].sort().reverse();
  const rel = nextMonth(month);
  return (
    <div className="pc-page">
      <div className="page-head">
        <div><h1>Payroll calculation</h1><p>Work out each person&apos;s pay for the working month, split it across work locations, and approve it. Working days of {monthName(month)} are released in {monthName(rel)}.</p></div>
        <MonthActions month={month} state={state} drafts={drafts} canStart={admin} />
      </div>
      <div className="card">
        <div className="pc-head">
          <form method="get" className="pc-mp"><input type="hidden" name="grp" value={grp} />
            <label>Working month <select name="month" defaultValue={month} onChange={undefined}>{picker.map((m) => <option key={m} value={m}>{monthName(m)}{months.find((x) => x.month === m)?.state === 'Open' ? ' (open)' : ''}</option>)}</select></label>
            <button className="btn ghost sm" type="submit">Go</button>
          </form>
          <span className={'pc-pill ' + (state === 'Open' ? 'open' : state === 'Closed' ? 'closed' : 'new')}>{state ?? 'Not started'}</span>
          {state === 'Open' && <span className="small muted">{drafts ? `${drafts} still in Draft` : 'Everything is decided'} · rows carry forward from {monthName(months.find((m) => m.month < month)?.month ?? month)}</span>}
        </div>
        {!state && <p className="muted" style={{ margin: '18px 4px' }}>{monthName(month)} has not been started. Starting it carries the active roster forward from the previous month, with each person&apos;s rate, fixed gross and CTC. Work locations start empty and are entered fresh each month, along with the hours.</p>}
        {summaryOnly && <p className="muted" style={{ margin: '18px 4px' }}>{monthName(month)} was loaded from history as group totals only, so there are no per-person rows. See it on the Dashboard.</p>}
        {state && !summaryOnly && <>
          <div className="ppl-bu pc-tabs">{GROUPS.map((g) => <Link key={g} href={href({ grp: g })} className={g === grp ? 'on' : ''}>{g}<b>{counts[g]}</b></Link>)}</div>
          <CalcGrid month={month} grp={grp} rows={rows.filter((r) => r.grp === grp).map((r) => ({ sid: r.sid, grp: r.grp, status: r.status, paid: r.paid, data: r.data }))}
            rates={ratesFor(rates, month, grp)} locs={locs} addable={addable} roles={roles} editable={admin && state === 'Open'} />
        </>}
      </div>
    </div>
  );
}
