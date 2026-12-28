import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import LiveFilters from '@/components/LiveFilters';
import { BUSINESS_UNITS, WORK_TYPES, initials } from '@/lib/people';

export const metadata = { title: 'Employees · Chapterone Academy' };
export const dynamic = 'force-dynamic';

type Row = { sid: string; name: string; status: string; work_type: string; role: string; bu: string; data: Record<string, unknown>; last_m: string | null; held: number };

export default async function Employees({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; wt?: string; bu?: string; role?: string }> }) {
  const sp = await searchParams;
  await requireUser();
  const status = sp.status ?? 'Active', q = (sp.q ?? '').trim().toLowerCase(), wt = sp.wt ?? '', bu = sp.bu ?? '', role = sp.role ?? '';
  const all = await sql<Row[]>`
    SELECT e.sid, e.name, e.status, e.work_type, e.role, e.bu, e.data,
      (SELECT max(m) FROM fin_payslip p WHERE p.sid = e.sid) AS last_m,
      COALESCE((SELECT sum(COALESCE((p.data->>'ret')::numeric,0) - COALESCE((p.data->>'rel')::numeric,0)) FROM fin_payslip p WHERE p.sid = e.sid),0)::float AS held
    FROM fin_employee e ORDER BY e.sid`;
  const roles = [...new Set(all.map((r) => r.role).filter(Boolean))].sort();
  const rows = all.filter((r) => (status === 'All' || r.status === status) && (!wt || r.work_type === wt) && (!bu || r.bu === bu || (bu !== 'Connectadot + Artico' && r.bu === 'Connectadot + Artico' && (bu === 'Connectadot' || bu === 'Artico'))) && (!role || r.role === role)
    && (!q || `${r.sid} ${r.name} ${r.role} ${String(r.data.email ?? '')}`.toLowerCase().includes(q)));
  const act = all.filter((r) => r.status === 'Active');
  const count = (f: (r: Row) => boolean) => act.filter(f).length;
  const qs = (o: Record<string, string>) => '?' + new URLSearchParams({ status, wt, bu, role, q: sp.q ?? '', ...o }).toString();
  return (
    <div className="ppl">
      <div className="page-head"><div><h1>Employees</h1></div></div>
      <div className="card">
        <LiveFilters className="ppl-filters">
          <input name="q" defaultValue={sp.q ?? ''} placeholder="Search name, ID, role or email" />
          <select name="status" defaultValue={status}><option>Active</option><option>Inactive</option><option>All</option></select>
          <select name="wt" defaultValue={wt}><option value="">All work types</option>{WORK_TYPES.map((x) => <option key={x}>{x}</option>)}</select>
          <select name="bu" defaultValue={bu}><option value="">All business units</option>{BUSINESS_UNITS.filter((x) => !x.includes('+')).map((x) => <option key={x}>{x}</option>)}</select>
          <select name="role" defaultValue={role}><option value="">All roles</option>{roles.map((x) => <option key={x}>{x}</option>)}</select>
          {(sp.q || wt || bu || role || status !== 'Active') && <Link className="btn ghost sm" href="/people">Clear</Link>}
        </LiveFilters>
        <div className="ppl-bu">
          {BUSINESS_UNITS.filter((x) => !x.includes('+')).map((b) => <Link key={b} href={`/people${qs({ bu: bu === b ? '' : b })}`} className={bu === b ? 'on' : ''}>{b} <b>{count((r) => r.bu === b || (r.bu === 'Connectadot + Artico' && (b === 'Connectadot' || b === 'Artico')))}</b></Link>)}
        </div>
        <div className="tbl-wrap"><table className="ppl-t">
          <thead><tr><th>Person</th><th>Role</th><th>Work type</th><th>Business unit</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sid}>
                <td><Link href={`/people/${r.sid}`} className="ppl-who"><span className="ppl-av">{initials(r.name)}</span><span><b>{r.name}</b><small>{r.sid}</small></span></Link></td>
                <td>{r.role || <span className="muted">–</span>}</td>
                <td>{r.work_type || '–'}</td>
                <td>{r.bu || '–'}</td>
                <td><span className={`pill ${r.status === 'Active' ? 'ok' : 'grey'}`}>{r.status}</span>{r.data.resignation ? <span className="pill warn" style={{ marginLeft: 4 }}>Resigning</span> : null}{r.data.probation ? <span className="pill sky" style={{ marginLeft: 4 }}>Probation</span> : null}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="muted" style={{ padding: 24, textAlign: 'center' }}>No one matches these filters.</td></tr>}
          </tbody>
        </table></div>
        <p className="muted small" style={{ margin: '10px 0 0' }}>{rows.length} of {all.length} people shown.</p>
      </div>
    </div>
  );
}
