import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { allRates } from '@/lib/paycalcDb';
import { GROUPS, monthName } from '@/lib/paycalc';
import { LocRow, NewLoc, RateForm } from '@/components/paycalc/SetupForms';

export const metadata = { title: 'Calculation setup · Chapterone Academy' };
export const dynamic = 'force-dynamic';
const KIND: Record<string, string> = { batch: 'Batch rate', demo: 'Demo rate', half: 'Half-pay rate' };

export default async function Setup() {
  const u = await requireUser(); const admin = u.role === 'admin';
  const rates = await allRates();
  const locs = await sql<{ loc: string; project: string; used: number }[]>`
    SELECT l.loc, l.project, (SELECT count(*)::int FROM pay_calc c, jsonb_array_elements(COALESCE(c.data->'alloc','[]'::jsonb)) a WHERE a->>'loc' = l.loc) AS used FROM pay_loc l ORDER BY (l.project = '') DESC, l.loc`;
  const projects = (await sql<{ name: string }[]>`SELECT name FROM project WHERE active ORDER BY sort`).map((p) => p.name);
  const cur = (kind: string, bu: string) => rates.filter((r) => r.kind === kind && r.bu === bu).sort((a, b) => (a.eff < b.eff ? 1 : -1))[0];
  const rows: [string, string][] = [['batch', 'Connectadot'], ['batch', 'Pitone'], ['batch', 'Artico'], ['batch', 'Clefverse'], ['demo', ''], ['half', '']];
  return (
    <div className="pc-page">
      <div className="page-head"><div><h1>Calculation setup</h1><p>The common rates used by the worksheet, and which project each work location belongs to.</p></div></div>
      <div className="ppl-cols">
        <div className="card ppl-box"><h3>Rates</h3>
          <p className="small muted" style={{ marginTop: 0 }}>Batch, demo and half-pay rates are common to everyone in a vertical. A new rate only affects months that are still open; closed months keep what they were paid. Each person&apos;s own hourly rate is set on their profile.</p>
          <table className="ppl-t pc-plain"><thead><tr><th>Rate</th><th className="rt">Current</th><th>From</th></tr></thead><tbody>
            {rows.map(([k, b]) => { const c = cur(k, b); return <tr key={k + b}><td>{KIND[k]}{b && <> · {b}</>}</td><td className="rt"><b>₹{c?.rate ?? '–'}</b></td><td>{c ? monthName(c.eff.slice(0, 7)) : ''}</td></tr>; })}
            <tr><td colSpan={3} className="small muted">Chapterone has no batch, demo or half-pay pay: it uses base pay plus other settlements.</td></tr>
          </tbody></table>
          <RateForm editable={admin} />
          <details style={{ marginTop: 12 }}><summary className="small">Rate history</summary>
            <table className="ppl-t pc-plain"><tbody>{rates.slice().sort((a, b) => (a.eff < b.eff ? 1 : -1)).map((r) => <tr key={r.kind + r.bu + r.eff}><td>{KIND[r.kind]}{r.bu && ` · ${r.bu}`}</td><td className="rt">₹{r.rate}</td><td>from {r.eff}</td></tr>)}</tbody></table></details>
          <p className="small muted">Verticals: {GROUPS.join(', ')}.</p>
        </div>
        <div className="card ppl-box"><h3>Work locations → projects</h3>
          <p className="small muted" style={{ marginTop: 0 }}>Work locations appear when you split someone&apos;s cost on the worksheet. Map each one to a project so the dashboard can show allocation by project. {locs.filter((l) => !l.project).length} not mapped yet.</p>
          <datalist id="pc-projects">{projects.map((p) => <option key={p} value={p} />)}</datalist>
          <table className="ppl-t pc-plain"><thead><tr><th>Work location</th><th>Project</th></tr></thead><tbody>
            {locs.map((l) => <LocRow key={l.loc + l.project} loc={l.loc} project={l.project} editable={admin} />)}
            {locs.length === 0 && <tr><td colSpan={2} className="muted">None yet.</td></tr>}
          </tbody></table>
          <NewLoc editable={admin} />
        </div>
      </div>
    </div>
  );
}
