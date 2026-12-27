'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Rule } from '@/lib/payentry';

const blank: Rule = { policy: 'Variable / Rate', designation: '', code: '', guidance: 'Employee', basis: 'Monthly', base_pay: null, hra: 0, sa: 0, na: 0, tds_app: false, tds_pct: 0, tds_basis: '', ret_app: false, ret_pct: 0, ret_basis: '', epf: 0, erpf: 0, pt: 0, lwf: 0, source: 'Internal Finance Rule', notes: '' };
/** The payroll rule master: one rule per role. Percentages are fractions (0.15 = 15%). */
export default function RulesGrid({ rules, editable, usage, policies }: { rules: Rule[]; editable: boolean; usage: Record<string, number>; policies: string[] }) {
  const r = useRouter();
  const [edit, setEdit] = useState<Rule | null>(null), [isNew, setIsNew] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const pct = (x: number) => (x ? (x * 100).toFixed(x * 1000 % 10 ? 2 : 1).replace(/\.0$/, '') + '%' : '–');
  const n = (x: number) => (x ? x.toLocaleString('en-IN') : '–');
  async function save() {
    if (!edit) return; setBusy(true); setMsg('');
    const res = await fetch('/api/payroll/rules', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(edit) });
    setBusy(false);
    if (!res.ok) { setMsg((await res.json().catch(() => ({}))).error ?? 'Could not save'); return; }
    setEdit(null); r.refresh();
  }
  async function del(d: string) {
    if (!confirm(`Delete the rule for "${d}"? People in this role will show "No rule matches" until you add it back.`)) return;
    await fetch('/api/payroll/rules', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ designation: d }) }); r.refresh();
  }
  const set = (k: keyof Rule, v: unknown) => setEdit({ ...edit!, [k]: v } as Rule);
  const f = (k: keyof Rule, label: string, w = 90) => <label className="small">{label}<input style={{ width: w }} value={String(edit![k] ?? '')} onChange={(e) => set(k, e.target.value)} /></label>;
  return (
    <div className="card">
      {editable && <div style={{ marginBottom: 10 }}><button className="btn sm" onClick={() => { setEdit({ ...blank }); setIsNew(true); }}>+ Add a rule</button></div>}
      <div className="pc-wrap"><table className="ppl-t pc-plain">
        <thead><tr><th>Role</th><th>Pay policy</th><th>Rule code</th><th>Work type</th><th>Pay basis</th><th className="rt">Base pay</th><th className="rt">HRA</th><th className="rt">Special</th><th className="rt">Network</th><th>TDS</th><th>Retention</th><th className="rt">Emp PF</th><th className="rt">Employer PF</th><th className="rt">Prof. tax</th><th className="rt">LWF</th><th>Source</th><th className="rt">People</th>{editable && <th />}</tr></thead>
        <tbody>{rules.map((x) => <tr key={x.designation}><td><b>{x.designation}</b></td><td>{x.policy || '–'}</td><td>{x.code}</td><td>{x.guidance}</td><td>{x.basis}</td><td className="rt">{n(x.base_pay ?? 0)}</td><td className="rt">{pct(x.hra)}</td><td className="rt">{pct(x.sa)}</td><td className="rt">{pct(x.na)}</td>
          <td>{x.tds_app ? pct(x.tds_pct) : '–'}</td><td>{x.ret_app ? `${pct(x.ret_pct)} ${x.ret_basis}` : '–'}</td><td className="rt">{n(x.epf)}</td><td className="rt">{n(x.erpf)}</td><td className="rt">{n(x.pt)}</td><td className="rt">{n(x.lwf)}</td><td className="small">{x.source}</td><td className="rt">{usage[x.designation.toLowerCase()] ?? 0}</td>
          {editable && <td style={{ whiteSpace: 'nowrap' }}><button className="pc-x" style={{ width: 'auto', padding: '0 6px' }} onClick={() => { setEdit({ ...x }); setIsNew(false); }}>Edit</button> <button className="pc-x" style={{ width: 'auto', padding: '0 6px' }} onClick={() => del(x.designation)}>×</button></td>}</tr>)}</tbody>
      </table></div>
      {edit && (
        <div className="ppl-modal" role="dialog" aria-label="Payroll rule"><div className="ppl-sheet" style={{ width: 'min(720px,100%)' }}>
          <div className="card-head"><h2>{isNew ? 'New rule' : edit.designation}</h2><button className="btn ghost sm" onClick={() => setEdit(null)}>Close</button></div>
          <div className="pc-cfg">
            {isNew ? f('designation', 'Role (must match the role in the employee database)', 220) : null}<label className="small">Pay policy<select value={edit.policy} onChange={(e) => set('policy', e.target.value)}><option value="" />{policies.map((p) => <option key={p}>{p}</option>)}</select></label>{f('code', 'Rule code')}{f('guidance', 'Work type guidance', 150)}{f('basis', 'Pay basis', 130)}{f('base_pay', 'Default base pay')}
            {f('hra', 'HRA (0.15 = 15%)')}{f('sa', 'Special allowance')}{f('na', 'Network allowance')}
            <label className="small">TDS applies<input type="checkbox" checked={edit.tds_app} onChange={(e) => set('tds_app', e.target.checked)} /></label>{f('tds_pct', 'TDS %')}{f('tds_basis', 'TDS basis', 150)}
            <label className="small">Retention applies<input type="checkbox" checked={edit.ret_app} onChange={(e) => set('ret_app', e.target.checked)} /></label>{f('ret_pct', 'Retention %')}{f('ret_basis', 'Retention basis', 150)}
            {f('epf', 'Employee PF (₹)')}{f('erpf', 'Employer PF (₹)')}{f('pt', 'Professional tax (₹)')}{f('lwf', 'Welfare / LWF (₹)')}{f('source', 'Source ("CTC Handbook" makes retention a CTC provision)', 220)}{f('notes', 'Notes', 220)}
          </div>
          <p className="small muted">Changing a rule updates Draft payroll entries. Approved entries keep the numbers they were approved with.</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>{msg && <span className="small" style={{ color: 'var(--bad)' }}>{msg}</span>}<button className="btn ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn" disabled={busy} onClick={save}>Save rule</button></div>
        </div></div>
      )}
    </div>
  );
}
