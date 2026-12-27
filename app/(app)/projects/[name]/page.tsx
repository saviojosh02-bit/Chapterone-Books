import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { fmt, monthName } from '@/lib/paycalc';
import { allocLines, matrix } from '@/lib/projects';
import AllocTable from '@/components/projects/AllocTable';

export const dynamic = 'force-dynamic';
export default async function Project({ params, searchParams }: { params: Promise<{ name: string }>; searchParams: Promise<{ status?: string }> }) {
  const [{ name: raw }, sp] = [await params, await searchParams];
  const u = await requireUser(); if (u.role !== 'admin') redirect('/overview');
  const name = decodeURIComponent(raw), status = sp.status === 'All' ? 'All' : 'Approved';
  const [p] = await sql<{ name: string }[]>`SELECT name FROM project WHERE name = ${name}`; if (!p) notFound();
  const lines = (await allocLines(status)).filter((l) => l.project === name);
  const emps = await sql<{ sid: string; name: string }[]>`SELECT sid, name FROM fin_employee`; const nm = new Map(emps.map((e) => [e.sid, e.name]));
  const byLoc = matrix(lines, (l) => l.loc), byGrp = matrix(lines, (l) => l.grp);
  const people = new Map<string, { sid: string; by: Record<string, number>; total: number }>();
  for (const l of lines) { const e = people.get(l.who) ?? { sid: l.who, by: {}, total: 0 }; people.set(l.who, e); e.by[l.month] = (e.by[l.month] ?? 0) + l.amt; e.total += l.amt; }
  const months = byLoc.months;
  return (
    <div className="pc-page">
      <div className="page-head"><div><p className="small"><Link href="/projects">‹ Projects</Link></p><h1>{name}</h1><p>Payroll cost allocated to this project · {status === 'All' ? 'all statuses' : 'approved rows'} · total ₹{fmt(byLoc.grand)}</p></div></div>
      <div className="card"><h3 style={{ margin: '0 0 8px' }}>By work location</h3><AllocTable m={byLoc} first="Work location" empty="No allocation yet." /></div>
      <div className="card" style={{ marginTop: 14 }}><h3 style={{ margin: '0 0 8px' }}>By vertical</h3><AllocTable m={byGrp} first="Vertical" empty="–" /></div>
      <div className="card" style={{ marginTop: 14 }}><h3 style={{ margin: '0 0 8px' }}>By person</h3>
        <div className="pc-wrap"><table className="ppl-t pc-plain"><thead><tr><th>Staff</th>{months.map((m) => <th key={m} className="rt">{monthName(m).slice(0, 3)}</th>)}<th className="rt">Total</th></tr></thead>
          <tbody>{[...people.values()].sort((a, b) => b.total - a.total).map((e) => <tr key={e.sid}><td>{e.sid} · {nm.get(e.sid) ?? ''}</td>{months.map((m) => <td key={m} className="rt">{fmt(e.by[m])}</td>)}<td className="rt"><b>{fmt(e.total)}</b></td></tr>)}</tbody></table></div></div>
    </div>
  );
}
