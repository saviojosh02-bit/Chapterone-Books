'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PAY_STATUSES, type Snap } from '@/lib/payentry';
import { fmt, monthName } from '@/lib/paycalc';

export type ERow = { sid: string; status: string; pay_status: string; in: { bonus_extra: number; other_ded: number; salary_hold: number; release: number; fnf: number; adjust: number; adjust_note: string; notes: string; actual_pay_date: string }; snap: Snap };
type NumKey = 'bonus_extra' | 'other_ded' | 'salary_hold' | 'release' | 'fnf' | 'adjust';

/** The monthly payroll entry in the fixed register format. Draft rows are fully editable; approved rows are frozen apart from payment status, pay date, notes and an adjustment. */
export default function EntryGrid({ month, rows: initial, editable }: { month: string; rows: ERow[]; editable: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial), [err, setErr] = useState(''), [busy, setBusy] = useState('');
  const key = (r: ERow) => r.sid;
  async function patch(r: ERow, body: Record<string, unknown>) {
    setBusy(r.sid); setErr('');
    const res = await fetch('/api/payroll/entry', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ month, sid: r.sid, ...body }) });
    setBusy('');
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(j.error ?? 'Could not save'); router.refresh(); return; }
    setRows((all) => all.map((x) => (key(x) === key(r) ? { ...x, snap: j.snap, status: j.status ?? x.status, pay_status: j.pay_status ?? x.pay_status, in: { ...x.in, ...((body.in as object) ?? {}) } } : x)));
    if (body.status) router.refresh();
  }
  const num = (r: ERow, k: NumKey, w = 70, onApproved = false) => {
    const locked = !editable || (r.status === 'Approved' && !onApproved);
    return locked ? <span>{fmt(r.in[k])}</span> : <input key={r.in[k]} className="pc-in" style={{ width: w }} inputMode="decimal" defaultValue={r.in[k] ? String(r.in[k]) : ''}
      onBlur={(e) => { const v = Number(e.target.value.replace(/[^0-9.\-]/g, '')) || 0; if (v !== r.in[k]) void patch(r, { in: { [k]: v } }); }} />;
  };
  const tot = useMemo(() => { const t = { manual: 0, bonus: 0, final: 0, tds: 0, ret: 0, epf: 0, erpf: 0, pt: 0, lwf: 0, other_ded: 0, salary_hold: 0, release: 0, fnf: 0, adjust: 0, net: 0, ctc: 0 };
    for (const r of rows) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += Number(r.snap[k]) || 0; return t; }, [rows]);
  const th = (t: string, c = '') => <th className={c}>{t}</th>;
  const pct = (x: number) => (x ? (x * 100).toFixed(2).replace(/\.?0+$/, '') + '%' : '–');
  return (
    <div className="pc">
      {err && <p className="small" style={{ color: 'var(--bad)' }}>{err}</p>}
      <div className="pc-wrap"><table className="pc-t">
        <thead><tr>{th('FY')}{th('Payroll month')}{th('Staff ID', 'pc-s0')}{th('Employee', 'pc-s1')}{th('Master status')}{th('Work type')}{th('Role')}{th('Business unit')}{th('Rule')}{th('Rule applies')}{th('Pay structure')}{th('Pay basis')}{th('Base / rate', 'rt')}{th('Fixed gross', 'rt')}
          {th('Manual / imported gross', 'rt')}{th('HRA %', 'rt')}{th('Special %', 'rt')}{th('Network %', 'rt')}{th('Calculated gross', 'rt')}{th('Bonus / additional', 'rt')}{th('Add bonus', 'rt')}{th('Final gross pay', 'rt')}{th('Gross source')}
          {th('TDS %', 'rt')}{th('TDS', 'rt')}{th('Retention %', 'rt')}{th('Retention', 'rt')}{th('Retention treatment')}{th('Employee PF', 'rt')}{th('Employer PF', 'rt')}{th('Prof. tax', 'rt')}{th('Welfare / LWF', 'rt')}
          {th('Other deductions', 'rt')}{th('Salary hold', 'rt')}{th('Retention release', 'rt')}{th('Exit / FnF', 'rt')}{th('Adjustment', 'rt')}{th('Net payable', 'rt')}{th('Approval')}{th('Payment')}{th('Standard pay date')}{th('Actual pay date')}{th('Notes')}{th('Employer cost / CTC', 'rt')}{th('Review')}</tr></thead>
        <tbody>{rows.map((r) => { const s = r.snap, A = r.status === 'Approved', ed = editable;
          return (
            <tr key={key(r)} className={busy === r.sid ? 'pc-hold' : ''}>
              <td>{s.fy}</td><td>{monthName(month)}</td><td className="pc-s0">{r.sid}</td><td className="pc-s1"><b>{s.name}</b></td><td>{s.status}</td><td>{s.wt}</td><td className="pc-role">{s.role}</td><td>{s.bu}</td><td>{s.code || '–'}</td><td>{s.applies ? 'YES' : 'NO'}</td><td>{s.structure || '–'}</td><td>{s.basis}</td>
              <td className="rt">{fmt(s.base)}</td><td className="rt">{fmt(s.fixed)}</td><td className="rt pc-c">{fmt(s.manual)}</td><td className="rt">{pct(s.hra)}</td><td className="rt">{pct(s.sa)}</td><td className="rt">{pct(s.na)}</td><td className="rt pc-c">{fmt(s.q)}</td>
              <td className="rt pc-c" title={s.bonus_auto ? `₹${s.bonus_auto} of this is the calculation total above the agreed gross` : ''}>{fmt(s.bonus)}</td><td className="rt">{num(r, 'bonus_extra', 64)}</td><td className="rt pc-c"><b>{fmt(s.final)}</b></td><td className="small">{s.source}</td>
              <td className="rt">{pct(s.tds_pct)}</td><td className="rt pc-c">{fmt(s.tds)}</td><td className="rt">{pct(s.ret_pct)}</td><td className="rt pc-c">{fmt(s.ret)}</td><td>{s.ret_treat}</td><td className="rt pc-c">{fmt(s.epf)}</td><td className="rt pc-c">{fmt(s.erpf)}</td><td className="rt pc-c">{fmt(s.pt)}</td><td className="rt pc-c">{fmt(s.lwf)}</td>
              <td className="rt">{num(r, 'other_ded', 64)}</td><td className="rt">{num(r, 'salary_hold', 64)}</td><td className="rt">{num(r, 'release', 64)}</td><td className="rt">{num(r, 'fnf', 64)}</td><td className="rt">{num(r, 'adjust', 64, true)}</td>
              <td className="rt pc-c"><b>{fmt(s.net)}</b></td>
              <td>{ed ? (A ? <><span className="pc-st st-Approved">Approved</span> {r.pay_status !== 'Paid' && <button className="pc-x" style={{ width: 'auto', padding: '0 6px' }} onClick={() => patch(r, { status: 'Draft' })} title="Reopen to change amounts">Edit</button>}</> : <button className="btn sm" onClick={() => { if (!s.flags.length || confirm(`Approve ${s.name} with these open points?\n\n${s.flags.join('\n')}`)) void patch(r, { status: 'Approved' }); }}>Approve</button>) : <span className={'pc-st st-' + r.status}>{r.status}</span>}</td>
              <td>{ed && A ? <select className="pc-st" value={r.pay_status} onChange={(e) => patch(r, { pay_status: e.target.value })}>{PAY_STATUSES.map((p) => <option key={p}>{p}</option>)}</select> : <span className="small muted">{A ? r.pay_status : '–'}</span>}</td>
              <td>{s.std_pay_date}</td>
              <td>{ed && A ? <input type="date" className="pc-in" defaultValue={r.in.actual_pay_date} key={r.in.actual_pay_date} onBlur={(e) => { if (e.target.value !== r.in.actual_pay_date) void patch(r, { in: { actual_pay_date: e.target.value } }); }} /> : r.in.actual_pay_date}</td>
              <td>{ed ? <input className="pc-in" style={{ width: 150 }} defaultValue={r.in.notes} onBlur={(e) => { if (e.target.value !== r.in.notes) void patch(r, { in: { notes: e.target.value } }); }} /> : r.in.notes}</td>
              <td className="rt pc-c">{fmt(s.ctc)}</td>
              <td className="small" style={{ color: s.flags.length ? 'var(--bad)' : undefined }}>{s.flags.length ? s.flags.join(' · ') : 'OK'}</td>
            </tr>); })}
          {rows.length === 0 && <tr><td colSpan={46} className="muted" style={{ padding: 24 }}>No payroll entries for {monthName(month)} yet. They are created when calculation rows are approved.</td></tr>}
        </tbody>
        <tfoot><tr><td colSpan={3} className="pc-s0" /><td className="pc-s1"><b>Total · {rows.length} people</b></td><td colSpan={10} /><td className="rt">{fmt(tot.manual)}</td><td colSpan={4} /><td className="rt">{fmt(tot.bonus)}</td><td /><td className="rt">{fmt(tot.final)}</td><td /><td /><td className="rt">{fmt(tot.tds)}</td><td /><td className="rt">{fmt(tot.ret)}</td><td />
          <td className="rt">{fmt(tot.epf)}</td><td className="rt">{fmt(tot.erpf)}</td><td className="rt">{fmt(tot.pt)}</td><td className="rt">{fmt(tot.lwf)}</td><td className="rt">{fmt(tot.other_ded)}</td><td className="rt">{fmt(tot.salary_hold)}</td><td className="rt">{fmt(tot.release)}</td><td className="rt">{fmt(tot.fnf)}</td><td className="rt">{fmt(tot.adjust)}</td><td className="rt">{fmt(tot.net)}</td><td colSpan={5} /><td className="rt">{fmt(tot.ctc)}</td><td /></tr></tfoot>
      </table></div>
    </div>
  );
}
