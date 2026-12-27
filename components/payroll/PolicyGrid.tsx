'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { STRUCTURES, type Policy } from '@/lib/payentry';

type Row = Policy & { roles: string[]; people: number };
const blank = { name: '', structure: 'Handbook CTC', hra: '', sa: '', na: '', notes: '', active: true };
/** The pay policy master: the handbook pay structures. Each role points to one; the allowance percentages left empty come from the role's rule. */
export default function PolicyGrid({ rows }: { rows: Row[] }) {
  const r = useRouter();
  const [e, setE] = useState<typeof blank | null>(null), [isNew, setIsNew] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const pct = (x: number | null) => (x == null ? 'from role rule' : (x * 100).toFixed(2).replace(/\.?0+$/, '') + '%');
  async function save() {
    if (!e) return; setBusy(true); setMsg('');
    const res = await fetch('/api/payroll/policy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) });
    setBusy(false); if (!res.ok) { setMsg((await res.json().catch(() => ({}))).error ?? 'Could not save'); return; } setE(null); r.refresh();
  }
  async function del(name: string) {
    if (!confirm(`Delete the policy "${name}"?`)) return;
    const res = await fetch('/api/payroll/policy', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
    if (!res.ok) alert((await res.json().catch(() => ({}))).error ?? 'Could not delete'); r.refresh();
  }
  const f = (k: 'name' | 'hra' | 'sa' | 'na' | 'notes', label: string, w = 110) => <label className="small">{label}<input style={{ width: w }} value={String(e![k])} onChange={(x) => setE({ ...e!, [k]: x.target.value })} /></label>;
  return (
    <div className="card">
      <div style={{ marginBottom: 10 }}><button className="btn sm" onClick={() => { setE({ ...blank }); setIsNew(true); }}>+ Add a policy</button></div>
      <div className="pc-wrap"><table className="ppl-t pc-plain">
        <thead><tr><th>Policy</th><th>Calculates pay as</th><th>HRA</th><th>Special</th><th>Network</th><th>Used by roles</th><th className="rt">People</th><th>Status</th><th>Notes</th><th /></tr></thead>
        <tbody>{rows.map((x) => <tr key={x.name}><td><b>{x.name}</b></td><td>{x.structure}</td><td>{pct(x.hra)}</td><td>{pct(x.sa)}</td><td>{pct(x.na)}</td><td className="small" style={{ maxWidth: 300, minWidth: 200 }}>{x.roles.join(', ') || '–'}</td><td className="rt">{x.people}</td><td>{x.active ? 'Active' : 'Off'}</td><td className="small">{x.notes}</td>
          <td style={{ whiteSpace: 'nowrap' }}><button className="pc-x" style={{ width: 'auto', padding: '0 6px' }} onClick={() => { setE({ name: x.name, structure: x.structure, hra: x.hra == null ? '' : String(x.hra), sa: x.sa == null ? '' : String(x.sa), na: x.na == null ? '' : String(x.na), notes: x.notes, active: x.active }); setIsNew(false); }}>Edit</button> <button className="pc-x" style={{ width: 'auto', padding: '0 6px' }} onClick={() => del(x.name)}>×</button></td></tr>)}</tbody>
      </table></div>
      {e && <div className="ppl-modal" role="dialog" aria-label="Pay policy"><div className="ppl-sheet" style={{ width: 'min(640px,100%)' }}>
        <div className="card-head"><h2>{isNew ? 'New pay policy' : e.name}</h2><button className="btn ghost sm" onClick={() => setE(null)}>Close</button></div>
        <div className="pc-cfg">
          {isNew && f('name', 'Policy name (for example Handbook CTC 2027)', 260)}
          <label className="small">Calculates pay as<select value={e.structure} onChange={(x) => setE({ ...e, structure: x.target.value })}>{STRUCTURES.map((s) => <option key={s}>{s}</option>)}</select></label>
          {f('hra', 'HRA (0.15 = 15%)')}{f('sa', 'Special allowance')}{f('na', 'Network allowance')}{f('notes', 'Notes', 300)}
          <label className="small">Active<input type="checkbox" checked={e.active} onChange={(x) => setE({ ...e, active: x.target.checked })} /></label>
        </div>
        <p className="small muted">Leave the allowance boxes empty to use each role&apos;s own rule. A changed policy updates Draft payroll entries; approved entries keep their numbers.</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>{msg && <span className="small" style={{ color: 'var(--bad)' }}>{msg}</span>}<button className="btn ghost" onClick={() => setE(null)}>Cancel</button><button className="btn" disabled={busy} onClick={save}>Save policy</button></div>
      </div></div>}
    </div>
  );
}
