'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call } from './api';

export function FetchRates() {
  const r = useRouter(); const [m, setM] = useState(''); const [b, setB] = useState(false);
  return <><button className="ix-pill" disabled={b} onClick={async () => { setB(true); const x = await call('/api/insights/rates', 'POST'); setB(false); setM(x.ok ? 'Rates updated' : x.error ?? 'Could not fetch'); r.refresh(); }}>{b ? 'Fetching…' : 'Fetch rates now'}</button>{m && <small className="muted"> {m}</small>}</>;
}

export function MovePicker({ rows }: { rows: { id: number; cas_id: string; name: string; start_date: string | null; inr: number }[] }) {
  const r = useRouter(); const [sel, setSel] = useState<number[]>(rows.map((x) => x.id)); const [m, setM] = useState('');
  const toggle = (id: number) => setSel((p) => (p.includes(id) ? p.filter((i) => i !== id) : [...p, id]));
  return (
    <div className="card section">
      <div className="table-wrap"><table className="ix-t"><thead><tr><th><input type="checkbox" checked={sel.length === rows.length} onChange={() => setSel(sel.length === rows.length ? [] : rows.map((x) => x.id))} /></th><th>CAS ID</th><th>Name</th><th>Start date</th><th className="num">MRR (INR)</th></tr></thead>
        <tbody>{rows.map((x) => <tr key={x.id}><td><input type="checkbox" checked={sel.includes(x.id)} onChange={() => toggle(x.id)} /></td><td>{x.cas_id}</td><td>{x.name}</td><td>{x.start_date ?? '—'}</td><td className="num">₹{x.inr.toLocaleString('en-IN')}</td></tr>)}
          {!rows.length && <tr><td colSpan={5} className="muted" style={{ padding: 20 }}>No new admissions right now.</td></tr>}</tbody></table></div>
      <div className="ix-acts" style={{ marginTop: 14 }}>
        <button className="btn" disabled={!sel.length} onClick={async () => { if (!confirm(`Move ${sel.length} students to Active?`)) return; const x = await call('/api/insights/promote', 'POST', { ids: sel }); setM(x.ok ? `Moved ${x.data?.moved} to Active` : x.error ?? 'Failed'); r.refresh(); }}>Move {sel.length} to Active</button>
        {m && <small className="muted">{m}</small>}
      </div>
    </div>
  );
}
