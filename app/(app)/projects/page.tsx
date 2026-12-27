import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { allocLines, matrix, NO_LOC } from '@/lib/projects';
import AllocTable from '@/components/projects/AllocTable';
import ProjectForm from '@/components/projects/ProjectForm';

export const metadata = { title: 'Projects · Chapterone Academy' };
export const dynamic = 'force-dynamic';

export default async function Projects({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const u = await requireUser(); if (u.role !== 'admin') redirect('/overview');
  const status = ['Approved', 'All'].includes(sp.status ?? '') ? sp.status! : 'Approved';
  const [projs, lines] = [await sql<{ name: string }[]>`SELECT name FROM project WHERE active ORDER BY sort`, await allocLines(status)];
  const names = new Set(projs.map((p) => p.name));
  const pm = matrix(lines.filter((l) => names.has(l.project)), (l) => l.project);
  for (const p of projs) if (!pm.rows.some((r) => r.key === p.name)) pm.rows.push({ key: p.name, sub: '', by: {}, est: {}, total: 0 });
  pm.rows.sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
  const other = lines.filter((l) => !names.has(l.project));
  const om = matrix(other, (l) => l.loc || NO_LOC);
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Projects</h1><p>Payroll cost of each project, month by month. It comes from the work allocation in the payroll calculation, through the work location → project map on the payroll Setup page.</p></div></div>
      <form method="get" className="ppl-filters"><select name="status" defaultValue={status}><option value="Approved">Approved rows</option><option value="All">All statuses</option></select><button className="btn ghost sm" type="submit">Apply</button></form>
      <div className="card"><h3 style={{ margin: '0 0 8px' }}>Payroll cost by project</h3>
        <AllocTable m={pm} first="Project" linkBase="/projects" empty="No allocation yet." />
        <p className="small muted" style={{ marginBottom: 12 }}>† includes an equal split: where the source listed several areas for one amount, it was divided equally until the real split is entered.</p>
        <ProjectForm />
      </div>
      <div className="card" style={{ marginTop: 14 }}><h3 style={{ margin: '0 0 4px' }}>Other work allocation (not a project)</h3>
        <p className="small muted" style={{ marginTop: 0 }}>Work locations that are not linked to a project. They are tracked on the Work locations tab of the payroll dashboard.</p>
        <AllocTable m={om} first="Work location" empty="Nothing outside projects." /></div>
    </div>
  );
}
