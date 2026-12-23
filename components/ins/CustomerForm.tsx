'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call, COUNTRIES, VERTICALS, VCOLOR, curOf, inrFmt, today, lineAmount, type Cust, type VLine } from './api';

type Line = { vertical: string; subjects: string; rate: string; batch: string };
const toLines = (c?: Cust): Line[] => {
  if (!c) return [];
  if (c.vlines?.length) return c.vlines.map((l) => ({ vertical: l.vertical, subjects: String(l.subjects), rate: String(l.rate), batch: String(l.batch) }));
  const vs = VERTICALS.filter((v) => c.verticals?.[v] === 'Active');
  return vs.map((v, i) => ({ vertical: v, subjects: i === 0 ? String(c.subjects) : '0', rate: i === 0 ? String(c.rate) : '0', batch: String(c.batch) }));
};

export default function CustomerForm({ initial, rates, editId }: { initial?: Cust; rates: Record<string, number>; editId?: number }) {
  const r = useRouter();
  const [f, setF] = useState({
    cas_id: initial?.cas_id ?? '', name: initial?.name ?? '', start_date: initial?.start_date ?? today(), inactive_date: initial?.inactive_date ?? '',
    country: initial?.country ?? '', currency: initial?.currency ?? '', status: initial?.status ?? 'New Admission',
  });
  const [lines, setLines] = useState<Line[]>(toLines(initial));
  const [final, setFinal] = useState(initial?.invoice_override != null ? String(initial.invoice_override) : '');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const up = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const cur = f.currency || (f.country ? curOf(f.country) : '');
  const num = (l: Line) => ({ subjects: Number(l.subjects) || 0, rate: Number(l.rate) || 0, batch: Number(l.batch) || 4 });
  const sumRows = lines.reduce((s, l) => s + lineAmount(num(l)), 0);
  const total = final.trim() !== '' && Number(final) >= 0 ? Number(final) : sumRows;
  const subj = lines.reduce((s, l) => s + num(l).subjects, 0);
  const hours = lines.reduce((s, l) => s + num(l).subjects * num(l).batch, 0);
  const fx = cur ? rates[cur] ?? 0 : 0;
  const setStatus = (s: string) => setF((p) => ({ ...p, status: s, inactive_date: s === 'Inactive' ? p.inactive_date || today() : '', start_date: initial?.status === 'Inactive' && (s === 'Active' || s === 'New Admission') ? today() : p.start_date }));
  const toggle = (v: string) => setLines((p) => (p.some((l) => l.vertical === v) ? p.filter((l) => l.vertical !== v) : [...p, { vertical: v, subjects: '1', rate: '', batch: '4' }]));
  const setLine = (v: string, k: keyof Line, val: string) => setLines((p) => p.map((l) => (l.vertical === v ? { ...l, [k]: val } : l)));
  async function save() {
    setBusy(true); setErr('');
    if (!lines.length) { setBusy(false); setErr('Pick at least one vertical'); return; }
    const vlines: VLine[] = lines.map((l) => ({ vertical: l.vertical, ...num(l) }));
    const body = { ...f, currency: cur || 'INR', start_date: f.start_date || null, inactive_date: f.inactive_date || null, country: f.country || null, vlines, invoice_override: final.trim() === '' ? null : Number(final),
      verticals: { ...(initial?.verticals ?? {}), ...Object.fromEntries(VERTICALS.filter((v) => !lines.some((l) => l.vertical === v) && initial?.verticals?.[v]).map((v) => [v, 'Inactive'])) } };
    const res = editId ? await call(`/api/insights/customers/${editId}`, 'PATCH', body) : await call('/api/insights/customers', 'POST', { customers: [body] });
    setBusy(false);
    if (!res.ok) { setErr(res.error ?? 'Could not save'); return; }
    r.push('/insights/revenue/customers/all'); r.refresh();
  }
  const free = VERTICALS.filter((v) => !lines.some((l) => l.vertical === v));
  return (
    <div className="ix-form">
      <div className="card section">
        <h3 className="ix-sec" style={{ marginTop: 0 }}>1 · Student</h3>
        <div className="ix-g2"><label>CAS ID<input className="ins-in" value={f.cas_id} onChange={(e) => up('cas_id', e.target.value)} placeholder="CAS1105" /></label>
          <label>Name<input className="ins-in" value={f.name} onChange={(e) => up('name', e.target.value)} placeholder="Student name" /></label></div>
        <h3 className="ix-sec">2 · Dates</h3>
        <div className="ix-g2"><label>Start date<input type="date" className="ins-in" value={f.start_date} onChange={(e) => up('start_date', e.target.value)} /><small>Filled with today. Click to pick another date.</small></label>
          <label>Inactive date<input type="date" className="ins-in" value={f.inactive_date} onChange={(e) => up('inactive_date', e.target.value)} /><small>Fills with today when the status is set to Inactive.</small></label></div>
        <h3 className="ix-sec">3 · Country and status</h3>
        <div className="ix-g2">
          <label>Country<select className="ins-in" value={f.country} onChange={(e) => setF((p) => ({ ...p, country: e.target.value, currency: e.target.value ? curOf(e.target.value) : p.currency }))}><option value="">Select country</option>{COUNTRIES.map((c) => <option key={c.name}>{c.name}</option>)}</select></label>
          <label>Status<select className="ins-in" value={f.status} onChange={(e) => setStatus(e.target.value)}><option>New Admission</option><option>Active</option><option>Inactive</option><option>Needs update</option></select></label>
        </div>
        <h3 className="ix-sec">4 · Verticals, subjects and pricing</h3>
        <div className="ix-chips">{VERTICALS.map((v) => { const on = lines.some((l) => l.vertical === v); return <button type="button" key={v} className={`ix-chip${on ? ' on' : ''}`} style={on ? { borderColor: VCOLOR[v], background: VCOLOR[v] + '1A' } : undefined} onClick={() => toggle(v)}><i style={{ background: VCOLOR[v] }} />{v}</button>; })}</div>
        {lines.length > 0 && <div className="table-wrap"><table className="ix-t"><thead><tr><th>Vertical</th><th>Subjects</th><th>Rate per hour</th><th>Batch</th><th className="num">Amount</th></tr></thead>
          <tbody>{lines.map((l) => <tr key={l.vertical}><td><i className="ix-dot" style={{ background: VCOLOR[l.vertical] }} />{l.vertical}</td>
            <td><input type="number" min={0} className="ins-in" style={{ width: 72 }} value={l.subjects} onChange={(e) => setLine(l.vertical, 'subjects', e.target.value)} /></td>
            <td><input type="number" min={0} step="0.01" className="ins-in" style={{ width: 96 }} value={l.rate} onChange={(e) => setLine(l.vertical, 'rate', e.target.value)} /></td>
            <td><select className="ins-in" value={l.batch} onChange={(e) => setLine(l.vertical, 'batch', e.target.value)}>{[4, 8, 12, 24].map((b) => <option key={b}>{b}</option>)}</select></td>
            <td className="num">{cur || '—'} {lineAmount(num(l)).toFixed(2)}</td></tr>)}
            <tr><td colSpan={4}><b>Total</b> <small className="muted">Sum of the rows above</small></td><td className="num"><b>{cur || '—'} {sumRows.toFixed(2)}</b></td></tr></tbody></table></div>}
        {lines.length > 0 && <label style={{ display: 'block', marginTop: 14 }}>Invoice amount ({cur || 'currency'}), final<input type="number" min={0} step="0.01" className="ins-in" style={{ maxWidth: 220 }} value={final} onChange={(e) => setFinal(e.target.value)} placeholder={sumRows.toFixed(2)} /><small>Optional. When filled, this amount is used for MRR and converted to INR, instead of the sum of the rows. Leave empty to use the sum.</small></label>}
        {free.length > 0 && lines.length > 0 && <button type="button" className="ix-pill" style={{ marginTop: 10 }} onClick={() => toggle(free[0])}>＋ Add another vertical</button>}
        {initial && !initial.vlines?.length && lines.length > 1 && <p className="muted" style={{ fontSize: 12 }}>This student came from the sheet with one price for all verticals. Enter the price for each vertical, then save.</p>}
        {err && <p className="ix-err">{err}</p>}
        <div className="ix-acts" style={{ marginTop: 18 }}><button className="btn" type="button" disabled={busy} onClick={save}>{busy ? 'Saving…' : editId ? 'Save changes' : 'Save customer'}</button><a className="ix-pill" href="/insights/revenue/customers/all">Cancel</a></div>
      </div>
      <div className="card section ix-calc">
        <h3 className="ix-sec" style={{ marginTop: 0 }}>Calculated for you</h3>
        <div className="ix-row"><span>Currency</span><b>{cur || '—'}</b></div>
        <div className="ix-row"><span>Total subjects</span><b>{subj}</b></div>
        <div className="ix-row"><span>Invoice amount</span><b>{cur} {total.toFixed(2)}</b></div>
        <div className="ix-row"><span>Today&apos;s rate</span><b>{fx ? `₹${fx.toFixed(2)}` : '—'}</b></div>
        <div className="ix-big"><span>Amount in INR</span><b>{fx ? inrFmt(total * fx) : '—'}</b><small>Per hour in INR: {fx && hours ? inrFmt((total * fx) / hours) : '—'}</small></div>
        <p className="muted" style={{ fontSize: 12 }}>Pick the country and these fill themselves. They change when the daily exchange rate changes.</p>
      </div>
    </div>
  );
}
