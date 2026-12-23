'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call } from './api';

export const REASONS = ['Student on holiday', 'Class paused', 'No class', 'Class stopped', 'Inactive', 'Advance payment', 'Irregular class', 'Expect to send monthly', 'Month-End'];
export type TRow = { id: number; cas_id: string; name: string; country: string | null; status: string; cur: string; price: number; rate: number; inr: number; sent: boolean; skipped: boolean; again: boolean; actual: number | null; note: string };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const raised = (x: TRow) => (x.status === 'New Admission' ? !x.skipped : x.sent);
const billed = (x: TRow) => (x.actual == null ? x.inr : Math.round(x.actual * x.rate));

export default function Tracker({ rows, admin }: { rows: TRow[]; admin: boolean }) {
  const r = useRouter();
  const [list, setList] = useState(rows); const [seg, setSeg] = useState('Active'); const [page, setPage] = useState(0); const [f, setF] = useState('Pending'); const [q, setQ] = useState(''); const [rf, setRf] = useState(''); const [msg, setMsg] = useState('');
  const isNew = seg === 'New Admission';
  const segRows = list.filter((x) => x.status === seg);
  const shown = segRows.filter((x) => (f === 'All' || (f === 'Raised') === raised(x)) && (!q || (x.name + x.cas_id).toLowerCase().includes(q.toLowerCase())) && (!rf || (rf === '__none' ? !x.note.trim() : x.note === rf)));
  const reasonOpts = [...REASONS, ...Array.from(new Set(segRows.map((x) => x.note.trim()).filter((n) => n && !REASONS.includes(n))))];
  const pages = Math.max(1, Math.ceil(shown.length / 25)); const pg = Math.min(page, pages - 1); const view = shown.slice(pg * 25, pg * 25 + 25);
  async function patch(id: number, body: object, local: Partial<TRow>) {
    const prev = list;
    setList((p) => p.map((y) => (y.id === id ? { ...y, ...local } : y)));
    const res = await call('/api/insights/tracker', 'PATCH', { customer_id: id, ...body });
    if (!res.ok) { setMsg(res.error ?? 'Failed'); setList(prev); return; }
    setMsg(''); r.refresh();
  }
  const tick = (x: TRow) => (isNew ? patch(x.id, { skipped: raised(x) }, { skipped: raised(x) }) : patch(x.id, { sent: !x.sent }, { sent: !x.sent }));
  const setAmt = (x: TRow, v: string) => { const n = Number(v); if (v === '' || !(n >= 0)) return; const full = Math.round(x.price * 100) === Math.round(n * 100); if (full ? x.actual == null : x.actual === n) return; patch(x.id, { actual: full ? null : n }, { actual: full ? null : n }); };
  const tab = (k: string, l: string) => <button key={k} className={seg === k ? 'on' : ''} onClick={() => { setSeg(k); setF(k === 'Active' ? 'Pending' : 'All'); setPage(0); }}>{l}<em>{list.filter((x) => x.status === k).length}</em></button>;
  const reasonMissing = (x: TRow) => (!raised(x) && isNew) || (raised(x) && billed(x) !== x.inr);
  return (
    <div>
      <div className="ix-tabs">{tab('Active', 'Active customers')}{tab('New Admission', 'New admissions')}</div>
      <div className="ix-tabs">{['Pending', 'Raised', 'All'].map((t) => <button key={t} className={f === t ? 'on' : ''} onClick={() => { setF(t); setPage(0); }}>{t}<em>{segRows.filter((x) => t === 'All' || (t === 'Raised') === raised(x)).length}</em></button>)}</div>
      <div className="ins-bar"><input className="ins-in" placeholder="Search name or CAS ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select className="ins-in" value={rf} onChange={(e) => { setRf(e.target.value); setPage(0); }} style={{ marginLeft: 10 }}><option value="">All reasons</option><option value="__none">No reason yet ({segRows.filter((x) => !x.note.trim()).length})</option>{reasonOpts.map((o) => <option key={o} value={o}>{o} ({segRows.filter((x) => x.note === o).length})</option>)}</select></div>
      {msg && <p className="ix-err">{msg}</p>}
      <div className="table-wrap"><table className="ix-t"><thead><tr><th>{isNew ? 'Raised on joining' : 'Invoice sent'}</th>{isNew && <th>Sent again</th>}<th>CAS ID</th><th>Name</th><th>Country</th><th>Currency</th><th className="num">Price</th><th className="num">Rate</th><th className="num">MRR (INR)</th><th className="num">Invoiced amount</th><th className="num">Invoiced (INR)</th><th className="num">Short (INR)</th><th>{isNew ? 'Reason (not raised or short)' : 'Reason (not sent or short)'}</th></tr></thead>
        <tbody>{view.map((x) => { const sh = raised(x) ? x.inr - billed(x) : 0; return <tr key={x.id}>
          <td><input type="checkbox" disabled={!admin} checked={raised(x)} onChange={() => tick(x)} /></td>
          {isNew && <td><input type="checkbox" disabled={!admin} checked={x.again} onChange={() => patch(x.id, { again: !x.again }, { again: !x.again })} /></td>}
          <td>{x.cas_id}</td><td>{x.name}</td><td>{x.country ?? '—'}</td><td>{x.cur}</td><td className="num">{x.price.toLocaleString('en-IN')}</td><td className="num">{x.rate.toFixed(2)}</td><td className="num">{rs(x.inr)}</td>
          <td className="num"><input key={`${x.id}-${x.actual}`} className="ins-in" type="number" min="0" step="0.01" style={{ width: 96, textAlign: 'right' }} disabled={!admin} defaultValue={x.actual ?? x.price} onBlur={(e) => setAmt(x, e.target.value)} /></td>
          <td className="num">{rs(raised(x) ? billed(x) : 0)}</td><td className="num" style={{ color: sh ? '#C0392B' : undefined }}>{sh ? rs(sh) : '—'}</td>
          <td><select className="ins-in" style={reasonMissing(x) && !x.note ? { borderColor: '#E55353' } : undefined} disabled={!admin} value={x.note} onChange={(e) => patch(x.id, { note: e.target.value }, { note: e.target.value })}><option value="">Select reason</option>{REASONS.map((r) => <option key={r} value={r}>{r}</option>)}{x.note && !REASONS.includes(x.note) && <option value={x.note}>{x.note}</option>}</select></td></tr>; })}
          {!shown.length && <tr><td colSpan={13} className="muted" style={{ padding: 20 }}>Nothing here.</td></tr>}</tbody></table></div>
      <div className="ix-pager"><span className="muted">{shown.length ? `${pg * 25 + 1}–${Math.min(shown.length, pg * 25 + 25)} of ${shown.length}` : '0 results'}</span><button disabled={pg === 0} onClick={() => setPage(pg - 1)}>‹ Prev</button><b>{pg + 1} / {pages}</b><button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next ›</button></div>
    </div>
  );
}
