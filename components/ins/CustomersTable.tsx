'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { call, inrFmt, dmy, VCOLOR, VERTICALS, invoiceOf, hoursOf, type Cust } from './api';

/** Indian financial year (April to March) of a start date, for example FY 2026-27. */
const fyOf = (d: string | null) => { if (!d) return ''; const y = +d.slice(0, 4), m = +d.slice(5, 7), a = m >= 4 ? y : y - 1; return `FY ${a}-${String((a + 1) % 100).padStart(2, '0')}`; };

/** Does a date pass a column filter? Filter is empty, "fy:FY 2026-27" or "m:2026-11". */
const hit = (d: string | null, f: string) => !f || (f.startsWith('fy:') ? fyOf(d) === f.slice(3) : (d ?? '').slice(0, 7) === f.slice(2));

export default function CustomersTable({ rows, rates, admin, initial }: { rows: Cust[]; rates: Record<string, number>; admin: boolean; initial?: { status?: string; vertical?: string } }) {
  const r = useRouter();
  const [tab, setTab] = useState(['Active', 'New Admission', 'Inactive'].includes(initial?.status ?? '') ? (initial!.status as string) : 'All'); const [q, setQ] = useState(''); const [country, setCountry] = useState(''); const [vert, setVert] = useState(VERTICALS.includes(initial?.vertical ?? '') ? (initial!.vertical as string) : '');
  const [page, setPage] = useState(0); const [sf, setSf] = useState(''); const [ef, setEf] = useState(''); const [fy, setFy] = useState(''); const [sel, setSel] = useState<number[]>([]); const [msg, setMsg] = useState('');
  const ok = (x: Cust, skip = '') => (!q || (x.name + x.cas_id).toLowerCase().includes(q.toLowerCase())) && (skip === 'country' || !country || x.country === country)
    && (skip === 'vert' || !vert || x.verticals?.[vert] === 'Active') && (skip === 'fy' || !fy || ef || sf || fyOf(x.start_date) === fy) && (skip === 'sf' || hit(x.start_date, sf)) && (skip === 'ef' || hit(x.inactive_date, ef));
  const base = useMemo(() => rows.filter((x) => ok(x)), [rows, q, country, vert, sf, ef, fy]); // eslint-disable-line react-hooks/exhaustive-deps
  // Each filter only offers choices that exist for the other filters already chosen.
  const countries = useMemo(() => [...new Set([...rows.filter((x) => ok(x, 'country')).map((x) => x.country), country].filter(Boolean))].sort() as string[], [rows, q, vert, sf, ef, fy, country]); // eslint-disable-line react-hooks/exhaustive-deps
  const vOpts = VERTICALS.filter((v) => v === vert || rows.some((x) => ok(x, 'vert') && x.verticals?.[v] === 'Active'));
  const count = (s: string) => base.filter((x) => s === 'All' || x.status === s).length;
  const tabbed = base.filter((x) => tab === 'All' || x.status === tab);
  const pages = Math.max(1, Math.ceil(tabbed.length / 25)); const pg = Math.min(page, pages - 1);
  const shown = tabbed.slice(pg * 25, pg * 25 + 25);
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
  /** Months offered in a date column, limited to the chosen financial year and to what exists for the other filters. */
  const dateOpts = (field: 'start_date' | 'inactive_date', skip: string, cur: string) => {
    const ms = new Set(rows.filter((x) => ok(x, skip)).map((x) => (x[field] ?? '').slice(0, 7)).filter((m) => m && (!fy || fyOf(`${m}-01`) === fy)));
    if (cur.startsWith('m:')) ms.add(cur.slice(2));
    return [...ms].sort().reverse();
  };
  const fys = [...new Set([...rows.filter((x) => ok(x, 'fy')).flatMap((x) => [fyOf(x.start_date), fyOf(x.inactive_date)]), fy].filter(Boolean))].sort().reverse();
  const mName = (k: string) => new Date(`${k}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dateSel = (val: string, set: (v: string) => void, opts: string[]) => (
    <select className="ix-hs" value={val} onChange={(e) => set(e.target.value)} title="Filter this column by month"><option value="">All months</option>
      {opts.map((m) => <option key={m} value={`m:${m}`}>{mName(m)}</option>)}</select>);
  return (
    <div className="card section">
      <div className="ix-tabs">{['All', 'Active', 'New Admission', 'Inactive'].map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setSel([]); setPage(0); }}>{t}<em>{count(t)}</em></button>)}</div>
      <div className="ins-bar">
        <input className="ins-in" placeholder="Search name or CAS ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <select className="ins-in" value={country} onChange={(e) => { setCountry(e.target.value); setPage(0); }}><option value="">Any country</option>{countries.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="ins-in" value={vert} onChange={(e) => { setVert(e.target.value); setPage(0); }}><option value="">Any vertical</option>{vOpts.map((v) => <option key={v}>{v}</option>)}</select>
        <select className="ins-in" value={fy} onChange={(e) => { setFy(e.target.value); setSf(''); setEf(''); setPage(0); }}><option value="">Any FY period</option>{fys.map((f) => <option key={f}>{f}</option>)}</select>
        {admin && <Link className="btn" style={{ marginLeft: 'auto' }} href="/insights/revenue/customers/new">＋ Add customer</Link>}
      </div>
      {admin && sel.length > 0 && <div className="ix-bulk"><b>{sel.length} selected</b>
        <button onClick={() => act({ action: 'status', status: 'Active' })}>Set Active</button>
        <button onClick={() => act({ action: 'status', status: 'Inactive' })}>Set Inactive</button>
        <button className="danger" onClick={() => act({ action: 'delete' }, `Delete ${sel.length} customers? This cannot be undone.`)}>Delete</button>
        <button onClick={() => setSel([])}>Clear</button></div>}
      {msg && <p className="muted" style={{ fontSize: 12 }}>{msg}</p>}
      <div className="table-wrap"><table className="ix-t"><thead><tr>
        {admin && <th><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? [] : shown.map((x) => x.id))} /></th>}
        <th>CAS ID</th><th>Name</th><th>Start{dateSel(sf, (v) => { setSf(v); setPage(0); }, dateOpts('start_date', 'sf', sf))}</th><th>Inactive{dateSel(ef, (v) => { setEf(v); setPage(0); }, dateOpts('inactive_date', 'ef', ef))}</th><th>Country</th><th className="num">Subj</th><th className="num">Rate</th><th className="num">Batch</th><th className="num">Invoice</th><th className="num">INR</th><th className="num">Per hr INR</th><th>Vertical</th><th>Status</th>{admin && <th />}</tr></thead>
        <tbody>{shown.map((x) => { const inv = invoiceOf(x); return (
          <tr key={x.id}>
            {admin && <td><input type="checkbox" checked={sel.includes(x.id)} onChange={() => toggle(x.id)} /></td>}
            <td>{x.cas_id}</td><td>{x.name}</td><td>{dmy(x.start_date)}</td><td>{dmy(x.inactive_date)}</td><td>{x.country ?? '—'}</td>
            <td className="num">{x.subjects}</td><td className="num">{x.rate}</td><td className="num">{x.batch}</td>
            <td className="num">{x.currency} {inv.toLocaleString('en-IN')}</td><td className="num">{inrFmt(inv * (rates[x.currency] ?? 0))}</td>
            <td className="num">{inrFmt(hoursOf(x) ? (inv * (rates[x.currency] ?? 0)) / hoursOf(x) : 0)}</td><td>{VERTICALS.filter((v) => x.verticals?.[v] === 'Active').map((v) => <span key={v} className="ix-vt"><i className="ix-dot" style={{ background: VCOLOR[v] }} />{v}</span>)}</td>
            <td><span className={`ix-st ${x.status.replace(' ', '')}`}>{x.status}</span></td>
            {admin && <td className="ix-rowacts"><Link href={`/insights/revenue/customers/${x.id}`}>Edit</Link> <button onClick={() => del1(x.id, x.name)}>Delete</button></td>}
          </tr>); })}
          {!shown.length && <tr><td colSpan={15} className="muted" style={{ padding: 20 }}>No customers match.</td></tr>}</tbody></table></div>
      <div className="ix-pager"><span className="muted">{tabbed.length ? `${pg * 25 + 1}–${Math.min(tabbed.length, pg * 25 + 25)} of ${tabbed.length}` : '0 results'}</span>
        <button disabled={pg === 0} onClick={() => setPage(pg - 1)}>‹ Prev</button><b>{pg + 1} / {pages}</b><button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next ›</button></div>
    </div>
  );
}
