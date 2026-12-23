'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call, COUNTRIES, VERTICALS, curOf, today, lineAmount, inrFmt } from './api';

type L = { vertical: string; subjects: string; rate: string; batch: string };
type Row = { cas_id: string; name: string; country: string; start_date: string; lines: L[] };
const blank = (): L => ({ vertical: '', subjects: '1', rate: '', batch: '4' });
const n = (l: L) => ({ subjects: Number(l.subjects) || 0, rate: Number(l.rate) || 0, batch: Number(l.batch) || 4 });

export default function BulkAdd({ rates }: { rates: Record<string, number> }) {
  const r = useRouter();
  const [step, setStep] = useState(1); const [text, setText] = useState(''); const [rows, setRows] = useState<Row[]>([]);
  const [all, setAll] = useState({ country: '', batch: '', status: 'New Admission', vertical: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const parsed = text.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => { const m = line.match(/^(\S+?)[\s,;\t]+(.+)$/); return m ? { cas_id: m[1].toUpperCase(), name: m[2].trim(), ok: true } : { cas_id: line, name: '', ok: false }; });
  const dupe = (id: string) => parsed.filter((p) => p.cas_id === id).length > 1;
  function next() {
    if (!parsed.length) { setErr('Paste at least one student'); return; }
    if (parsed.some((p) => !p.ok || dupe(p.cas_id))) { setErr('Fix the rows marked in the check column first'); return; }
    setErr(''); setRows(parsed.map((p) => ({ cas_id: p.cas_id, name: p.name, country: '', start_date: today(), lines: [blank()] }))); setStep(2);
  }
  const setRow = (i: number, patch: Partial<Row>) => setRows((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setLine = (i: number, k: number, patch: Partial<L>) => setRows((p) => p.map((x, j) => (j === i ? { ...x, lines: x.lines.map((l, m) => (m === k ? { ...l, ...patch } : l)) } : x)));
  const addLine = (i: number) => setRows((p) => p.map((x, j) => (j === i ? { ...x, lines: [...x.lines, blank()] } : x)));
  const delLine = (i: number, k: number) => setRows((p) => p.map((x, j) => (j === i ? { ...x, lines: x.lines.filter((_, m) => m !== k) } : x)));
  const drop = (i: number) => setRows((p) => p.filter((_, j) => j !== i));
  function applyAll() {
    setRows((p) => p.map((x) => ({ ...x, country: all.country || x.country, lines: x.lines.map((l, k) => (k === 0 ? { ...l, vertical: all.vertical || l.vertical } : l)).map((l) => ({ ...l, batch: all.batch || l.batch })) })));
  }
  const totalOf = (x: Row) => x.lines.reduce((s, l) => s + lineAmount(n(l)), 0);
  async function save() {
    setErr('');
    for (const x of rows) {
      if (x.lines.some((l) => !l.vertical)) { setErr(`Pick a vertical for every line of ${x.cas_id}`); return; }
      if (new Set(x.lines.map((l) => l.vertical)).size !== x.lines.length) { setErr(`${x.cas_id} has the same vertical twice`); return; }
    }
    setBusy(true);
    const customers = rows.map((x) => ({ cas_id: x.cas_id, name: x.name, country: x.country || null, currency: x.country ? curOf(x.country) : 'INR', start_date: x.start_date || null, status: all.status,
      vlines: x.lines.map((l) => ({ vertical: l.vertical, ...n(l) })), verticals: {} }));
    const res = await call('/api/insights/customers', 'POST', { customers }); setBusy(false);
    if (!res.ok) { setErr(res.error ?? 'Could not save'); return; }
    r.push('/insights/revenue/customers/all'); r.refresh();
  }
  const steps = <div className="ix-steps"><span className={step === 1 ? 'on' : ''}><b>1</b> CAS IDs and names</span><span className={step === 2 ? 'on' : ''}><b>2</b> Details for everyone</span></div>;
  if (step === 1) return (
    <>{steps}<div className="card section"><h3 className="ix-sec" style={{ marginTop: 0 }}>Paste CAS IDs and names</h3>
      <p className="muted" style={{ marginTop: 0 }}>One student per line: CAS ID, then name. You can paste two columns straight from Excel.</p>
      <textarea className="ins-in ix-area" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'CAS1105, Anaya Rao\nCAS1106, Liam Cooper'} />
      {parsed.length > 0 && <><p style={{ margin: '12px 0 6px' }}><b>Detected: {parsed.length} students</b></p>
        <div className="table-wrap"><table className="ix-t"><thead><tr><th>#</th><th>CAS ID</th><th>Name</th><th>Check</th></tr></thead>
          <tbody>{parsed.slice(0, 50).map((p, i) => <tr key={i}><td>{i + 1}</td><td>{p.cas_id}</td><td>{p.name}</td><td>{!p.ok ? 'Name missing' : dupe(p.cas_id) ? 'Repeated' : 'Ready'}</td></tr>)}</tbody></table></div></>}
      {err && <p className="ix-err">{err}</p>}
      <div className="ix-acts" style={{ marginTop: 12 }}><button className="btn" onClick={next}>Next · fill the details →</button><a className="ix-pill" href="/insights/revenue/customers">Cancel</a></div></div></>
  );
  return (
    <>{steps}<div className="card section"><h3 className="ix-sec" style={{ marginTop: 0 }}>Details for {rows.length} students</h3>
      <div className="ins-bar"><span className="muted">Same for everyone?</span>
        <select className="ins-in" value={all.country} onChange={(e) => setAll({ ...all, country: e.target.value })}><option value="">Country</option>{COUNTRIES.map((c) => <option key={c.name}>{c.name}</option>)}</select>
        <select className="ins-in" value={all.batch} onChange={(e) => setAll({ ...all, batch: e.target.value })}><option value="">Batch</option>{[4, 8, 12, 24].map((b) => <option key={b}>{b}</option>)}</select>
        <select className="ins-in" value={all.status} onChange={(e) => setAll({ ...all, status: e.target.value })}><option>New Admission</option><option>Active</option><option>Inactive</option></select>
        <select className="ins-in" value={all.vertical} onChange={(e) => setAll({ ...all, vertical: e.target.value })}><option value="">Vertical</option>{VERTICALS.map((v) => <option key={v}>{v}</option>)}</select>
        <button className="ix-pill" onClick={applyAll}>Apply to all</button></div>
      <div className="table-wrap"><table className="ix-t"><thead><tr><th>Student</th><th>Start date</th><th>Country</th><th>Vertical</th><th>Subjects</th><th>Rate / hr</th><th>Batch</th><th className="num">Invoice</th><th className="num">INR</th><th /></tr></thead>
        <tbody>{rows.map((x, i) => { const cur = x.country ? curOf(x.country) : 'INR'; const tot = totalOf(x); return x.lines.map((l, k) => (
          <tr key={x.cas_id + k} className={k > 0 ? 'ix-sub' : ''}>
            {k === 0 ? <><td><b>{x.cas_id}</b><br /><small className="muted">{x.name}</small></td>
              <td><input type="date" className="ins-in" value={x.start_date} onChange={(e) => setRow(i, { start_date: e.target.value })} /></td>
              <td><select className="ins-in" value={x.country} onChange={(e) => setRow(i, { country: e.target.value })}><option value="">—</option>{COUNTRIES.map((c) => <option key={c.name}>{c.name}</option>)}</select></td></> : <td colSpan={3} className="muted" style={{ textAlign: 'right' }}>{x.cas_id} · vertical {k + 1}</td>}
            <td><select className="ins-in" value={l.vertical} onChange={(e) => setLine(i, k, { vertical: e.target.value })}><option value="">Pick…</option>{VERTICALS.map((v) => <option key={v}>{v}</option>)}</select></td>
            <td><input type="number" min={0} className="ins-in" style={{ width: 60 }} value={l.subjects} onChange={(e) => setLine(i, k, { subjects: e.target.value })} /></td>
            <td><input type="number" min={0} step="0.01" className="ins-in" style={{ width: 80 }} value={l.rate} onChange={(e) => setLine(i, k, { rate: e.target.value })} /></td>
            <td><select className="ins-in" value={l.batch} onChange={(e) => setLine(i, k, { batch: e.target.value })}>{[4, 8, 12, 24].map((b) => <option key={b}>{b}</option>)}</select></td>
            <td className="num">{k === 0 ? `${cur} ${tot.toFixed(2)}` : ''}</td><td className="num">{k === 0 ? (rates[cur] ? inrFmt(tot * rates[cur]) : '—') : ''}</td>
            <td className="ix-rowacts">{k === 0 ? <><button onClick={() => addLine(i)} style={{ color: '#2A5BD6' }}>＋ Add vertical</button><button onClick={() => drop(i)}>Remove</button></> : <button onClick={() => delLine(i, k)}>Remove vertical</button>}</td></tr>)); })}</tbody></table></div>
      {err && <p className="ix-err">{err}</p>}
      <div className="ix-acts" style={{ marginTop: 12 }}><button className="ix-pill" onClick={() => setStep(1)}>← Back</button><button className="btn" disabled={busy || !rows.length} onClick={save}>{busy ? 'Saving…' : `Add ${rows.length} students`}</button></div></div></>
  );
}
