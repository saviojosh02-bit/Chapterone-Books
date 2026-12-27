'use client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CALC_STATUSES, derive, fmt, fmtS, monthName, type Alloc, type Calc, type Rates, type RowData } from '@/lib/paycalc';

export type GridRow = { sid: string; grp: string; status: string; paid: string; data: RowData };
type Props = { month: string; grp: string; rows: GridRow[]; rates: Rates; locs: { loc: string; project: string }[]; addable: { sid: string; name: string }[]; roles: string[]; editable: boolean };
const NUMCOLS = ['hours', 'batch', 'demo', 'half', 'other', 'base', 'bonus'] as const;

export default function CalcGrid({ month, grp, rows: initial, rates, locs, addable, roles, editable }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [saving, setSaving] = useState(0), [err, setErr] = useState(''), [note, setNote] = useState(''), [savedAt, setSavedAt] = useState('');
  const [allocFor, setAllocFor] = useState<string | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => setRows(initial), [initial]);
  const chap = grp === 'Chapterone';
  const rk = (r: GridRow) => r.sid + '|' + r.grp;

  const pending = useRef<Record<string, { sid: string; grp: string; data: Partial<RowData>; status?: string }>>({});
  async function send(k: string) {
    const p = pending.current[k]; if (!p) return;
    delete pending.current[k]; clearTimeout(timers.current[k]);
    setSaving((n) => n + 1); setErr('');
    const res = await fetch('/api/paycalc/row', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ month, sid: p.sid, grp: p.grp, data: p.data, status: p.status }) });
    setSaving((n) => n - 1);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(j.error ?? 'Could not save, refresh and try again'); return; }
    setSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    if (j.notes?.length) setNote(j.notes.join(' · '));
  }
  function save(r: GridRow, body: { data?: Partial<RowData>; status?: string }, now = false) {
    const k = rk(r);
    const p = pending.current[k] ?? { sid: r.sid, grp: r.grp, data: {} };
    pending.current[k] = { ...p, data: { ...p.data, ...(body.data ?? {}) }, status: body.status ?? p.status };
    clearTimeout(timers.current[k]);
    if (now) void send(k); else timers.current[k] = setTimeout(() => void send(k), 450);
  }
  /** The Save button: send every change still waiting, then confirm. */
  async function saveAll() { await Promise.all(Object.keys(pending.current).map((k) => send(k))); setSavedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })); router.refresh(); }
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { if (Object.keys(pending.current).length) { e.preventDefault(); } }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h); }, []);
  function edit(r: GridRow, patch: Partial<RowData>, now = false) {
    const data = { ...r.data, ...patch }; data.calc = derive(data, r.grp, rates);
    setRows((all) => all.map((x) => (rk(x) === rk(r) ? { ...x, data } : x)));
    save(r, { data: patch }, now);
  }
  function setStatus(r: GridRow, status: string) {
    setRows((all) => all.map((x) => (rk(x) === rk(r) ? { ...x, status } : x)));
    save(r, { status }, true);
  }
  async function add(sid: string) {
    if (!sid) return;
    const res = await fetch('/api/paycalc/row', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ month, sid, grp }) });
    if (!res.ok) { setErr((await res.json().catch(() => ({}))).error ?? 'Could not add'); return; }
    router.refresh();
  }
  async function remove(r: GridRow) {
    if (!confirm(`Remove ${r.data.name} from ${monthName(month)} (${grp})?`)) return;
    const res = await fetch('/api/paycalc/row', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ month, sid: r.sid, grp: r.grp }) });
    if (!res.ok) { setErr((await res.json().catch(() => ({}))).error ?? 'Could not remove'); return; }
    router.refresh();
  }

  const tot = useMemo(() => {
    const t = { hours: 0, batch: 0, demo: 0, half: 0, other: 0, base: 0, bonus: 0, hoursTotal: 0, batchTotal: 0, demoTotal: 0, halfTotal: 0, actual: 0, gross: 0, total: 0, alloc: 0, leak: 0, ctc: 0 };
    for (const r of rows) { const d = r.data, c = d.calc ?? derive(d, r.grp, rates); for (const k of NUMCOLS) t[k] += Number(d[k]) || 0; for (const k of ['hoursTotal', 'batchTotal', 'demoTotal', 'halfTotal', 'actual', 'gross', 'total', 'alloc', 'leak', 'ctc'] as const) t[k] += c[k]; }
    return t;
  }, [rows, rates]);

  const ro = !editable;
  const lk = (r: GridRow) => ro || r.status === 'Approved';
  const num = (r: GridRow, k: keyof RowData, w = 64) => lk(r) ? <span className="pc-n">{fmt(Number(r.data[k]))}</span> :
    <input className="pc-in" style={{ width: w }} inputMode="decimal" value={Number(r.data[k]) ? String(r.data[k]) : ''} onChange={(e) => { const v = e.target.value.replace(/[^0-9.\-]/g, ''); edit(r, { [k]: v === '' || v === '-' ? 0 : Number(v) } as never); }} />;
  const sorted = rows;
  const cur = rows.find((r) => rk(r) === allocFor) ?? null;

  const th = (t: string, cls = '') => <th className={cls}>{t}</th>;
  return (
    <div className="pc">
      <div className="pc-bar">
        <div className="pc-rates">
          {!chap && <><span>Batch rate <b>₹{rates.batch}</b></span><span>Demo rate <b>₹{rates.demo}</b></span><span>Half-pay rate <b>₹{rates.half}</b></span></>}
          <span className="pc-save">{err ? <em style={{ color: 'var(--bad)' }}>{err}</em> : saving > 0 ? 'Saving…' : editable ? (savedAt ? `Saved at ${savedAt}` : 'All changes saved') : 'View only'}</span>
          {note && <span className="small" style={{ color: 'var(--ok, #1a7f4b)' }}>{note}</span>}
        </div>
        {editable && <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn sm" onClick={saveAll} disabled={saving > 0}>Save workings</button>
          <select className="pc-add" value="" onChange={(e) => add(e.target.value)} aria-label="Add a person" disabled={addable.length === 0}>
            <option value="">{addable.length ? '+ Add a person…' : 'Everyone active is already here'}</option>{addable.map((a) => <option key={a.sid} value={a.sid}>{a.name} ({a.sid})</option>)}
          </select>
        </div>}
        <datalist id="pc-roles">{roles.map((r) => <option key={r} value={r} />)}</datalist>
      </div>
      <div className="pc-wrap">
        <table className="pc-t">
          <thead><tr>
            {th('Staff ID', 'pc-s0')}{th('Employee', 'pc-s1')}{th('Work type')}{th('Role')}{th('Business unit')}
            {chap ? <>{th('Other settlements', 'rt')}{th('Base pay', 'rt')}{th('Gross pay', 'rt')}{th('Total month pay', 'rt')}</> :
              <>{th('Subject')}{th('Actual rate', 'rt')}{th('Total hours', 'rt')}{th('Batch hours', 'rt')}{th('Hours total', 'rt')}{th('Batch total', 'rt')}{th('Demo class', 'rt')}{th('Total demo', 'rt')}{th('Half pay', 'rt')}{th('Total half pay', 'rt')}{th('Other settlements', 'rt')}{th('Actual class taken', 'rt')}{th('Gross pay', 'rt')}{th('Bonus (full time)', 'rt')}{th('Total month pay', 'rt')}</>}
            {th('Work allocation', 'rt')}{th('Leakage', 'rt')}{th('Status')}{th('Remarks')}{th('Monthly CTC / employer cost', 'rt')}{th('Payroll month')}{editable && th('')}
          </tr></thead>
          <tbody>
            {sorted.map((r) => {
              const d = r.data, c: Calc = d.calc ?? derive(d, r.grp, rates);
              const grossIn = !chap && d.wt !== 'Contractor', ctcIn = d.wt === 'Employee', L = lk(r);
              return (
                <tr key={rk(r)} className={r.status === 'Declined' ? 'pc-dec' : r.status === 'Hold' ? 'pc-hold' : ''}>
                  <td className="pc-s0">{r.sid}</td><td className="pc-s1"><b>{d.name}</b></td><td>{d.wt}</td><td className="pc-role">{L ? d.role : <>
                    <input key={d.role} list="pc-roles" className="pc-in" style={{ width: 150 }} defaultValue={d.role} title="Saved to the employee database from this month onwards" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== d.role) edit(r, { role: v }, true); else e.target.value = d.role; }} />
                    {/probation/i.test(d.role) && <button className="pc-x" style={{ width: 'auto', padding: '0 6px', marginLeft: 4 }} title="Probation is over" onClick={() => { const n = d.role.replace(/probation/i, 'Tutor'); if (confirm(`End probation for ${d.name}?\nRole changes from "${d.role}" to "${n}" and is saved to the employee database from ${monthName(month)} onwards.`)) edit(r, { role: n }, true); }}>End probation</button>}
                  </>}</td><td>{r.grp}</td>
                  {chap ? <>
                    <td className="rt">{num(r, 'other', 80)}</td><td className="rt">{num(r, 'base', 84)}</td><td className="rt pc-c">{fmt(c.gross)}</td><td className="rt pc-c"><b>{fmt(c.total)}</b></td>
                  </> : <>
                    <td>{L ? d.subject : <input className="pc-in" style={{ width: 90 }} value={d.subject} onChange={(e) => edit(r, { subject: e.target.value })} />}</td>
                    <td className="rt">{L ? <span className="pc-n">{fmt(d.rate)}</span> : <input key={d.rate} className="pc-in" style={{ width: 56 }} inputMode="decimal" defaultValue={d.rate ? String(d.rate) : ''} title="Saved to the employee database from this month onwards" onBlur={(e) => { const v = Number(e.target.value.replace(/[^0-9.]/g, '')) || 0; if (v !== d.rate) edit(r, { rate: v }, true); }} />}</td><td className="rt">{num(r, 'hours', 56)}</td><td className="rt">{num(r, 'batch', 50)}</td>
                    <td className="rt pc-c">{fmt(c.hoursTotal)}</td><td className="rt pc-c">{fmt(c.batchTotal)}</td>
                    <td className="rt">{num(r, 'demo', 50)}</td><td className="rt pc-c">{fmt(c.demoTotal)}</td>
                    <td className="rt">{num(r, 'half', 50)}</td><td className="rt pc-c">{fmt(c.halfTotal)}</td>
                    <td className="rt">{num(r, 'other', 70)}</td><td className="rt pc-c">{fmt(c.actual)}</td>
                    <td className="rt">{grossIn ? num(r, 'gross', 80) : <span className="pc-c">{fmt(c.gross)}</span>}</td>
                    <td className="rt">{num(r, 'bonus', 64)}</td><td className="rt pc-c"><b>{fmt(c.total)}</b></td>
                  </>}
                  <td className="rt"><button className="pc-alloc" disabled={false} onClick={() => setAllocFor(rk(r))} title="Split across work locations">{c.alloc ? fmt(c.alloc) : '+ add'}{d.alloc.length > 1 && <small>{d.alloc.length}</small>}</button></td>
                  <td className={'rt pc-c ' + (c.leak < 0 ? 'pc-neg' : '')}>{fmtS(c.leak) === '0' ? '–' : fmtS(c.leak)}</td>
                  <td>{editable && r.status === 'Approved' ? <><span className="pc-st st-Approved">Approved</span> <button className="pc-x" style={{ width: 'auto', padding: '0 6px' }} onClick={() => setStatus(r, 'Draft')} title="Reopen this row to change it">Edit</button></> : editable ? <select className={'pc-st st-' + r.status} value={r.status} onChange={(e) => setStatus(r, e.target.value)}>{CALC_STATUSES.map((s) => <option key={s}>{s}</option>)}</select> : <span className={'pc-st st-' + r.status}>{r.status}{r.paid ? ' · ' + r.paid : ''}</span>}</td>
                  <td>{L ? d.remarks : <input className="pc-in" style={{ width: 170 }} value={d.remarks} onChange={(e) => edit(r, { remarks: e.target.value })} />}</td>
                  <td className="rt">{ctcIn && !L ? num(r, 'ctc', 80) : <span className="pc-c">{fmt(c.ctc)}</span>}</td>
                  <td className="pc-mo">{monthName(month)}</td>
                  {editable && <td>{!L && <button className="pc-x" onClick={() => remove(r)} title="Remove from this month" aria-label={`Remove ${d.name}`}>×</button>}</td>}
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={30} className="muted" style={{ padding: 24 }}>No one in this vertical for {monthName(month)} yet.</td></tr>}
          </tbody>
          <tfoot><tr>
            <td className="pc-s0" /><td className="pc-s1"><b>Total · {rows.length} people</b></td><td /><td /><td />
            {chap ? <><td className="rt">{fmt(tot.other)}</td><td className="rt">{fmt(tot.base)}</td><td className="rt">{fmt(tot.gross)}</td><td className="rt">{fmt(tot.total)}</td></> :
              <><td /><td /><td className="rt">{fmt(tot.hours)}</td><td className="rt">{fmt(tot.batch)}</td><td className="rt">{fmt(tot.hoursTotal)}</td><td className="rt">{fmt(tot.batchTotal)}</td><td className="rt">{fmt(tot.demo)}</td><td className="rt">{fmt(tot.demoTotal)}</td><td className="rt">{fmt(tot.half)}</td><td className="rt">{fmt(tot.halfTotal)}</td><td className="rt">{fmt(tot.other)}</td><td className="rt">{fmt(tot.actual)}</td><td className="rt">{fmt(tot.gross)}</td><td className="rt">{fmt(tot.bonus)}</td><td className="rt">{fmt(tot.total)}</td></>}
            <td className="rt">{fmt(tot.alloc)}</td><td className="rt">{fmtS(tot.leak)}</td><td /><td /><td className="rt">{fmt(tot.ctc)}</td><td />{editable && <td />}
          </tr></tfoot>
        </table>
      </div>
      {cur && <AllocModal row={cur} locs={locs} editable={editable && cur.status !== 'Approved'} onClose={() => setAllocFor(null)} onSave={(alloc) => { edit(cur, { alloc }); setAllocFor(null); }} />}
    </div>
  );
}

function AllocModal({ row, locs, editable, onClose, onSave }: { row: GridRow; locs: { loc: string; project: string }[]; editable: boolean; onClose: () => void; onSave: (a: Alloc[]) => void }) {
  const [lines, setLines] = useState<Alloc[]>(row.data.alloc.length ? row.data.alloc.map((a) => ({ ...a })) : [{ loc: '', amt: 0 }]);
  const proj = (l: string) => locs.find((x) => x.loc === l)?.project;
  const sum = lines.reduce((s, a) => s + (Number(a.amt) || 0), 0);
  return (
    <div className="ppl-modal" role="dialog" aria-label="Work allocation">
      <div className="ppl-sheet" style={{ width: 'min(560px,100%)' }}>
        <div className="card-head"><h2>Work allocation · {row.data.name}</h2><button className="btn ghost sm" onClick={onClose}>Close</button></div>
        <p className="small muted" style={{ marginTop: 0 }}>Split this person&apos;s cost across the work locations they worked on. Each location maps to a project on the Setup page.</p>
        <datalist id="pc-locs">{locs.map((l) => <option key={l.loc} value={l.loc} />)}</datalist>
        <div className="pc-lines">
          {lines.map((a, i) => (
            <Fragment key={i}>
              <input list="pc-locs" placeholder="Work location (e.g. TRO)" disabled={!editable} value={a.loc} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, loc: e.target.value } : x)))} />
              <input inputMode="decimal" placeholder="Amount ₹" disabled={!editable} value={a.amt ? String(a.amt) : ''} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, amt: Number(e.target.value.replace(/[^0-9.\-]/g, '')) || 0 } : x)))} />
              <small className="muted">{a.loc ? proj(a.loc) || 'No project yet' : ''}</small>
              {editable && <button className="pc-x" onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label="Remove line">×</button>}
            </Fragment>
          ))}
        </div>
        {editable && <button className="btn ghost sm" onClick={() => setLines([...lines, { loc: '', amt: 0 }])}>+ Add location</button>}
        <p style={{ margin: '14px 0' }}>Total allocated <b>₹{fmt(sum) === '–' ? 0 : fmt(sum)}</b></p>
        {editable && <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" onClick={() => onSave(lines.filter((a) => a.loc || a.amt))}>Done</button></div>}
      </div>
    </div>
  );
}
