'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GROUPS } from '@/lib/paycalc';

async function post(body: unknown) { return fetch('/api/paycalc/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }

export function RateForm({ editable }: { editable: boolean }) {
  const r = useRouter();
  const [kind, setKind] = useState('batch'), [bu, setBu] = useState('Connectadot'), [rate, setRate] = useState(''), [eff, setEff] = useState(''), [err, setErr] = useState('');
  if (!editable) return null;
  async function go() { setErr(''); const res = await post({ type: 'rate', kind, bu, rate: Number(rate), eff }); if (!res.ok) { setErr((await res.json().catch(() => ({}))).error ?? 'Failed'); return; } setRate(''); r.refresh(); }
  return (
    <div className="ppl-filters" style={{ marginTop: 12 }}>
      <select value={kind} onChange={(e) => setKind(e.target.value)}><option value="batch">Batch rate</option><option value="demo">Demo rate</option><option value="half">Half-pay rate</option></select>
      {kind === 'batch' && <select value={bu} onChange={(e) => setBu(e.target.value)}>{GROUPS.filter((g) => g !== 'Chapterone').map((g) => <option key={g}>{g}</option>)}</select>}
      <input style={{ width: 120 }} inputMode="decimal" placeholder="New rate ₹" value={rate} onChange={(e) => setRate(e.target.value)} />
      <input style={{ width: 150 }} type="date" value={eff} onChange={(e) => setEff(e.target.value)} aria-label="Effective from" />
      <button className="btn sm" onClick={go}>Save rate</button>{err && <span className="small" style={{ color: 'var(--bad)' }}>{err}</span>}
    </div>
  );
}

export function LocRow({ loc, project, editable }: { loc: string; project: string; editable: boolean }) {
  const r = useRouter();
  const [v, setV] = useState(project), [saved, setSaved] = useState(true);
  async function save() { if (v === project) return; const res = await post({ type: 'loc', loc, project: v }); setSaved(res.ok); if (res.ok) r.refresh(); }
  return (
    <tr><td><b>{loc}</b></td>
      <td>{editable ? <><input list="pc-projects" className="pc-in" style={{ width: 220 }} placeholder="Project name" value={v} onChange={(e) => { setV(e.target.value); setSaved(false); }} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />{!saved && <small className="muted"> unsaved</small>}</> : project || <span className="muted">Not mapped</span>}</td>
    </tr>
  );
}

export function NewLoc({ editable }: { editable: boolean }) {
  const r = useRouter(); const [loc, setLoc] = useState(''), [project, setProject] = useState('');
  if (!editable) return null;
  async function go() { if (!loc.trim()) return; const res = await post({ type: 'loc', loc, project }); if (res.ok) { setLoc(''); setProject(''); r.refresh(); } }
  return <div className="ppl-filters" style={{ marginTop: 12 }}><input placeholder="New work location" value={loc} onChange={(e) => setLoc(e.target.value)} /><input placeholder="Project (optional)" value={project} onChange={(e) => setProject(e.target.value)} /><button className="btn sm" onClick={go}>Add location</button></div>;
}
