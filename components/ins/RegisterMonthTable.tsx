'use client';
import { useMemo, useState } from 'react';
import { downloadXlsx, stamp } from './exportXlsx';

export type RegRow = { cas: string; name: string; type: string; start: string; inactive: string; status: string; country: string; currency: string; verticals: string; invoice: number | null; inr: number; sent: boolean; billed: number; short: number; again: boolean; reason: string };
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const COLS = ['CAS ID', 'Student', 'Type', 'Start date', 'Inactive date', 'Status now', 'Country', 'Currency', 'Vertical', 'Invoice (INR)', 'Invoice sent', 'Billed (INR)', 'Short (INR)', 'Invoiced again', 'Reason'];

/** Every student of a closed month with start date, inactive date, sent or not, and reason. Filters apply to the export. */
export default function RegisterMonthTable({ rows, label, verticals }: { rows: RegRow[]; label: string; verticals: string[] }) {
  const [q, setQ] = useState(''); const [type, setType] = useState(''); const [sent, setSent] = useState(''); const [vert, setVert] = useState('');
  const f = useMemo(() => rows.filter((r) => (!q || (r.name + r.cas).toLowerCase().includes(q.toLowerCase())) && (!type || r.type === type) && (!sent || (sent === 'sent' ? r.sent : !r.sent)) && (!vert || r.verticals.split(', ').includes(vert))), [rows, q, type, sent, vert]);
  const out = (r: RegRow) => [r.cas, r.name, r.type, r.start, r.inactive, r.status, r.country, r.currency, r.verticals, r.inr, r.sent ? 'Yes' : 'No', r.billed, r.short, r.again ? 'Yes' : '', r.reason];
  const tot = f.reduce((s, r) => s + r.inr, 0), sv = f.filter((r) => r.sent).reduce((s, r) => s + r.inr, 0);
  return (
    <div className="uk-card" data-noexport>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        <input className="ins-in" placeholder="Search name or CAS ID" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="ins-in" value={type} onChange={(e) => setType(e.target.value)}><option value="">Active and new</option><option>Active</option><option>New admission</option></select>
        <select className="ins-in" value={sent} onChange={(e) => setSent(e.target.value)}><option value="">Sent and not sent</option><option value="sent">Sent</option><option value="not">Not sent</option></select>
        <select className="ins-in" value={vert} onChange={(e) => setVert(e.target.value)}><option value="">All verticals</option>{verticals.map((v) => <option key={v}>{v}</option>)}</select>
        <span className="muted" style={{ fontSize: 13 }}>{f.length} of {rows.length} students · sent ₹{num(sv)} · not sent ₹{num(tot - sv)}</span>
        <button type="button" className="ix-pill ix-exp" style={{ marginLeft: 'auto' }} onClick={() => downloadXlsx(`Monthly register ${label} ${stamp()}`, [{ name: label, header: COLS, rows: f.map(out) }])}>⬇ Export {f.length} rows to Excel</button>
      </div>
      <div className="table-wrap" style={{ maxHeight: '70vh', overflow: 'auto' }}><table className="ix-t" style={{ width: '100%' }}>
        <thead><tr>{COLS.map((c, i) => <th key={c} className={i === 9 || i === 11 || i === 12 ? 'num' : ''}>{c}</th>)}</tr></thead>
        <tbody>{f.map((r) => <tr key={r.cas}><td><b>{r.cas}</b></td><td>{r.name}</td><td>{r.type}</td><td>{r.start || '—'}</td><td>{r.inactive || '—'}</td><td>{r.status}</td><td>{r.country || '—'}</td><td>{r.currency}</td><td>{r.verticals || '—'}</td>
          <td className="num">{num(r.inr)}</td><td style={{ color: r.sent ? '#12875A' : '#C47A00', fontWeight: 700 }}>{r.sent ? 'Sent' : 'Not sent'}</td><td className="num">{num(r.billed)}</td><td className="num">{r.short ? num(r.short) : '—'}</td><td>{r.again ? 'Yes' : ''}</td>
          <td>{r.reason ? <span className="uk-tag">{r.reason}</span> : ''}</td></tr>)}
          {!f.length && <tr><td colSpan={COLS.length} className="muted" style={{ padding: 16 }}>No students match.</td></tr>}</tbody></table></div>
    </div>
  );
}
