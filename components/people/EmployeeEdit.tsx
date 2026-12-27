'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BUSINESS_UNITS, FIELDS, STATUSES, WORK_TYPES, type Employee } from '@/lib/people';

/** Admin-only editor for one employee. Work type, role and business unit are required while the person is Active. */
export default function EmployeeEdit({ emp }: { emp: Employee }) {
  const r = useRouter();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [core, setCore] = useState({ status: emp.status, work_type: emp.work_type, role: emp.role, bu: emp.bu });
  const [data, setData] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.map((f) => [f.key, String(emp.data[f.key] ?? '')])));
  async function save() {
    setBusy(true); setErr('');
    const res = await fetch(`/api/people/employees/${emp.sid}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...core, data }) });
    setBusy(false);
    if (!res.ok) { setErr((await res.json().catch(() => ({}))).error ?? 'Could not save'); return; }
    setOpen(false); r.refresh();
  }
  if (!open) return <button className="btn ghost sm ppl-edit" onClick={() => setOpen(true)}>Edit</button>;
  return (
    <div className="ppl-modal" role="dialog" aria-label="Edit employee">
      <div className="ppl-sheet">
        <div className="card-head"><h2>Edit {emp.name}</h2><button className="btn ghost sm" onClick={() => setOpen(false)}>Close</button></div>
        <div className="ppl-form">
          <label>Status<select value={core.status} onChange={(e) => setCore({ ...core, status: e.target.value })}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Work type *<select value={core.work_type} onChange={(e) => setCore({ ...core, work_type: e.target.value })}><option value="" />{WORK_TYPES.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Role *<input value={core.role} onChange={(e) => setCore({ ...core, role: e.target.value })} /></label>
          <label>Business unit *<select value={core.bu} onChange={(e) => setCore({ ...core, bu: e.target.value })}><option value="" />{BUSINESS_UNITS.map((x) => <option key={x}>{x}</option>)}</select></label>
          {FIELDS.map((f) => <label key={f.key} className={f.type === 'area' ? 'wide' : ''}>{f.label}{f.type === 'area' ? <textarea rows={2} value={data[f.key]} onChange={(e) => setData({ ...data, [f.key]: e.target.value })} /> : <input type={f.type === 'date' ? 'date' : 'text'} value={f.type === 'date' ? data[f.key].slice(0, 10) : data[f.key]} onChange={(e) => setData({ ...data, [f.key]: e.target.value })} />}</label>)}
        </div>
        {err && <p className="small" style={{ color: 'var(--bad)' }}>{err}</p>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="btn ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div>
      </div>
    </div>
  );
}
