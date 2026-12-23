'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call } from './api';

export type TRow = { id: number; cas_id: string; name: string; country: string | null; status: string; inr: number; sent: boolean; note: string };

export default function Tracker({ rows, admin }: { rows: TRow[]; admin: boolean }) {
  const r = useRouter();
  const [list, setList] = useState(rows); const [page, setPage] = useState(0); const [f, setF] = useState('Pending'); const [q, setQ] = useState(''); const [msg, setMsg] = useState('');
  const shown = list.filter((x) => (f === 'All' || (f === 'Sent') === x.sent) && (!q || (x.name + x.cas_id).toLowerCase().includes(q.toLowerCase())));
  const pages = Math.max(1, Math.ceil(shown.length / 25)); const pg = Math.min(page, pages - 1); const view = shown.slice(pg * 25, pg * 25 + 25);
  async function patch(id: number, body: object) {
    const res = await call('/api/insights/tracker', 'PATCH', { customer_id: id, ...body });
    if (!res.ok) { setMsg(res.error ?? 'Failed'); return false; } return true;
  }
  async function tick(x: TRow) { const v = !x.sent; setList((p) => p.map((y) => (y.id === x.id ? { ...y, sent: v } : y))); if (await patch(x.id, { sent: v })) r.refresh(); }
  return (
    <div>
      <div className="ix-tabs">{['Pending', 'Sent', 'All'].map((t) => <button key={t} className={f === t ? 'on' : ''} onClick={() => { setF(t); setPage(0); }}>{t}<em>{list.filter((x) => t === 'All' || (t === 'Sent') === x.sent).length}</em></button>)}</div>
      <div className="ins-bar"><input className="ins-in" placeholder="Search name or CAS ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
</div>
      {msg && <p className="ix-err">{msg}</p>}
      <div className="table-wrap"><table className="ix-t"><thead><tr><th>Invoice sent</th><th>CAS ID</th><th>Name</th><th>Country</th><th>Status</th><th className="num">MRR (INR)</th><th>If not sent, why</th></tr></thead>
        <tbody>{view.map((x) => <tr key={x.id}>
          <td><input type="checkbox" disabled={!admin} checked={x.sent} onChange={() => tick(x)} /></td><td>{x.cas_id}</td><td>{x.name}</td><td>{x.country ?? '—'}</td>
          <td><span className={`ix-st ${x.status.replace(' ', '')}`}>{x.status}</span></td><td className="num">₹{x.inr.toLocaleString('en-IN')}</td>
          <td><input className="ins-in" disabled={!admin} defaultValue={x.note} placeholder="Reason" onBlur={async (e) => { if (e.target.value !== x.note) { if (await patch(x.id, { note: e.target.value })) setList((p) => p.map((y) => (y.id === x.id ? { ...y, note: e.target.value } : y))); } }} /></td></tr>)}
          {!shown.length && <tr><td colSpan={7} className="muted" style={{ padding: 20 }}>Nothing here.</td></tr>}</tbody></table></div>
      <div className="ix-pager"><span className="muted">{shown.length ? `${pg * 25 + 1}–${Math.min(shown.length, pg * 25 + 25)} of ${shown.length}` : '0 results'}</span><button disabled={pg === 0} onClick={() => setPage(pg - 1)}>‹ Prev</button><b>{pg + 1} / {pages}</b><button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next ›</button></div>
    </div>
  );
}
