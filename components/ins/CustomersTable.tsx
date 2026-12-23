'use client';
import { downloadXlsx, stamp } from './exportXlsx';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { call, inrFmt, dmy, VCOLOR, VERTICALS, invoiceOf, hoursOf, type Cust } from './api';

const subjKey = (x: Cust) => { const n = x.vlines?.length ? x.vlines.reduce((t, l) => t + l.subjects, 0) : x.subjects; return n >= 4 ? '4+' : String(Math.max(1, n)); };
export default function CustomersTable({ rows, rates, admin, initial }: { rows: Cust[]; rates: Record<string, number>; admin: boolean; initial?: { status?: string; vertical?: string; country?: string; subjects?: string } }) {
  const r = useRouter();
  const [tab, setTab] = useState(['All', 'Active', 'New Admission', 'Inactive', 'Needs update'].includes(initial?.status ?? '') ? (initial!.status as string) : 'Active'); const [q, setQ] = useState(''); const [country, setCountry] = useState(initial?.country ?? ''); const [subj, setSubj] = useState(['1', '2', '3', '4+'].includes(initial?.subjects ?? '') ? (initial!.subjects as string) : ''); const [vert, setVert] = useState(VERTICALS.includes(initial?.vertical ?? '') ? (initial!.vertical as string) : '');
  const [page, setPage] = useState(0);  const [sel, setSel] = useState<number[]>([]); const [msg, setMsg] = useState('');
  const base = useMemo(() => rows.filter((x) => (!q || (x.name + x.cas_id).toLowerCase().includes(q.toLowerCase())) && (!country || (country === 'none' ? !x.country : x.country === country)) && (!subj || subjKey(x) === subj) && (!vert || (x.status === 'Inactive' ? !!x.verticals?.[vert] : x.verticals?.[vert] === 'Active'))), [rows, q, country, vert, subj]);
  const countries = useMemo(() => [...new Set(rows.map((x) => x.country).filter(Boolean))].sort() as string[], [rows]);
  const count = (s: string) => base.filter((x) => s === 'All' || x.status === s).length;
  const tabbed = base.filter((x) => tab === 'All' || x.status === tab);
  const pages = Math.max(1, Math.ceil(tabbed.length / 25)); const pg = Math.min(page, pages - 1);
  const shown = tabbed.slice(pg * 25, pg * 25 + 25);
  const exportAll = () => downloadXlsx(`Customers ${tab} ${stamp()}`, [{ name: tab, header: ['CAS ID', 'Name', 'Status', 'Start date', 'Inactive date', 'Country', 'Currency', 'Subjects', 'Rate', 'Batch', 'Invoice', 'Invoice (INR)', 'Verticals'],
    rows: tabbed.map((x) => [x.cas_id, x.name, x.status, x.start_date ?? '', x.inactive_date ?? '', x.country ?? '', x.currency, x.subjects, Number(x.rate), x.batch, invoiceOf(x), Math.round(invoiceOf(x) * (rates[x.currency] ?? 0)), VERTICALS.filter((v) => x.verticals?.[v] === 'Active').join(', ')]) }]);
  const allOn = shown.length > 0 && shown.every((x) => sel.includes(x.id));
  const toggle = (id: number) => setSel((p) => (p.includes(id) ? p.filter((i) => i !== id) : [...p, id]));
  async function act(body: object, ask?: string) {
    if (ask && !confirm(ask)) return;
    const res = await call('/api/insights/customers', 'PATCH', { ids: sel, ...body });
    if (!res.ok) { setMsg(res.error ?? 'Failed'); return; }
    setSel([]); setMsg('Done'); r.refresh();
  }
  async function del1(id: number, name: string) {
    if (!confirm(`Delete ${name}? This cannot be undone.`)) return;
    const res = await call(`/api/insights/customers/${id}`, 'DELETE'); if (!res.ok) setMsg(res.error ?? 'Failed'); else r.refresh();
  }
  return (
    <div className="card section">
      <div className="ix-tabs">{['All', 'Active', 'New Admission', 'Inactive', 'Needs update'].map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setSel([]); setPage(0); }}>{t}<em>{count(t)}</em></button>)}</div>
      <div className="ins-bar">
        <input className="ins-in" placeholder="Search name or CAS ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select className="ins-in" value={country} onChange={(e) => { setCountry(e.target.value); setPage(0); }}><option value="">Any country</option><option value="none">No country</option>{countries.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="ins-in" value={vert} onChange={(e) => { setVert(e.target.value); setPage(0); }}><option value="">Any vertical</option>{VERTICALS.map((v) => <option key={v}>{v}</option>)}</select>
        <select className="ins-in" value={subj} onChange={(e) => { setSubj(e.target.value); setPage(0); }}><option value="">Any subjects</option><option value="1">1 subject</option><option value="2">2 subjects</option><option value="3">3 subjects</option><option value="4+">4+ subjects</option></select>
        <button type="button" className="ix-pill ix-exp" style={{ marginLeft: 'auto' }} onClick={exportAll}>⬇ Export {tabbed.length} to Excel</button>
        {admin && <Link className="btn" style={{ marginLeft: 8 }} href="/insights/revenue/customers/new">＋ Add customer</Link>}
      </div>
      {admin && sel.length > 0 && <div className="ix-bulk"><b>{sel.length} selected</b>
        <button onClick={() => act({ action: 'status', status: 'Active' })}>Set Active</button>
        <button onClick={() => act({ action: 'status', status: 'Inactive' })}>Set Inactive</button>
        <button className="danger" onClick={() => act({ action: 'delete' }, `Delete ${sel.length} customers? This cannot be undone.`)}>Delete</button>
        <button onClick={() => setSel([])}>Clear</button></div>}
      {msg && <p className="muted" style={{ fontSize: 12 }}>{msg}</p>}
      <div className="table-wrap" data-noexport><table className="ix-t"><thead><tr>
        {admin && <th><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? [] : shown.map((x) => x.id))} /></th>}
        <th>CAS ID</th><th>Name</th><th>Start date</th><th>Inactive date</th><th>Country</th><th className="num">Subjects</th><th className="num">Rate</th><th className="num">Batch</th><th className="num">Invoice</th><th className="num">Invoice INR</th><th className="num">Invoice INR per hour</th><th>Vertical</th><th>Status</th>{admin && <th />}</tr></thead>
        <tbody>{shown.map((x) => { const inv = invoiceOf(x); return (
          <tr key={x.id}>
            {admin && <td><input type="checkbox" checked={sel.includes(x.id)} onChange={() => toggle(x.id)} /></td>}
            <td>{admin ? <Link href={`/insights/revenue/customers/${x.id}`} className="ix-lk">{x.cas_id}</Link> : x.cas_id}</td><td>{admin ? <Link href={`/insights/revenue/customers/${x.id}`} className="ix-lk">{x.name}</Link> : x.name}</td><td>{dmy(x.start_date)}</td><td>{dmy(x.inactive_date)}</td><td>{x.country ?? '—'}</td>
            <td className="num">{x.subjects}</td><td className="num">{x.rate}</td><td className="num">{x.batch}</td>
            <td className="num">{x.currency} {inv.toLocaleString('en-IN')}</td><td className="num">{inrFmt(inv * (rates[x.currency] ?? 0))}</td>
            <td className="num">{inrFmt(hoursOf(x) ? (inv * (rates[x.currency] ?? 0)) / hoursOf(x) : 0)}</td><td>{VERTICALS.filter((v) => !!x.verticals?.[v]).map((v) => { const on = x.verticals[v] === 'Active' && x.status !== 'Inactive'; return <span key={v} className="ix-vt" style={on ? undefined : { opacity: 0.55 }} title={on ? 'Active' : 'Inactive'}><i className="ix-dot" style={{ background: on ? VCOLOR[v] : '#9CA3AF' }} />{v}</span>; })}</td>
            <td><span className={`ix-st ${x.status.replace(' ', '')}`}>{x.status}</span></td>
            {admin && <td className="ix-rowacts"><Link href={`/insights/revenue/customers/${x.id}`}>Edit</Link> <button onClick={() => del1(x.id, x.name)}>Delete</button></td>}
          </tr>); })}
          {!shown.length && <tr><td colSpan={15} className="muted" style={{ padding: 20 }}>No customers match.</td></tr>}</tbody></table></div>
      <div className="ix-pager"><span className="muted">{tabbed.length ? `${pg * 25 + 1}–${Math.min(tabbed.length, pg * 25 + 25)} of ${tabbed.length}` : '0 results'}</span>
        <button disabled={pg === 0} onClick={() => setPage(pg - 1)}>‹ Prev</button><b>{pg + 1} / {pages}</b><button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next ›</button></div>
    </div>
  );
}
