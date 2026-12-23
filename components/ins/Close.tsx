'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call } from './api';

export type CloseSummary = { aN: number; aS: number; aSInr: number; aPInr: number; nN: number; nS: number; nSInr: number; nPInr: number; nAgain: number; nAgainInr: number; shortN: number; shortInr: number; noReason: number; nextName: string };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

/** Review screen first: counts and amounts of what was and was not sent, with reasons, before anything is frozen into the register. */
export function CloseMonth({ label, monthName, sum }: { label?: string; monthName: string; sum: CloseSummary }) {
  const r = useRouter(); const [m, setM] = useState(''); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const line = (l: string, n: number, s: number, si: number, pi: number, bold?: boolean) => <tr style={bold ? { fontWeight: 700 } : undefined}><td>{l}</td><td className="num">{n}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{s}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{n - s}</td><td className="num">{rs(si)}</td><td className="num">{rs(pi)}</td></tr>;
  async function confirmClose() {
    setBusy(true); const res = await call('/api/insights/close', 'POST');
    if (!res.ok) { setM(res.error ?? 'Failed'); setBusy(false); } else { r.push('/insights/revenue/register'); r.refresh(); }
  }
  return <><button type="button" onClick={() => setOpen(true)}>{label ?? 'Close month'}</button>{m && <small style={{ color: '#fff' }}> {m}</small>}
    {open && <div style={{ position: 'fixed', inset: 0, background: 'rgba(16,34,79,.45)', display: 'grid', placeItems: 'center', zIndex: 60, padding: 20 }} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div style={{ background: '#fff', color: '#10224F', borderRadius: 20, padding: '24px 26px', maxWidth: 780, width: '100%', maxHeight: '90vh', overflow: 'auto' }}>
        <h2 style={{ margin: 0 }}>Close {monthName}: review first</h2>
        <p className="muted">Check this before it moves to the Monthly register. Nothing changes until you confirm.</p>
        <table className="ix-t"><thead><tr><th></th><th className="num">Students</th><th className="num">Invoice sent</th><th className="num">Not sent</th><th className="num">Sent (INR)</th><th className="num">Not sent (INR)</th></tr></thead>
          <tbody>{line('Active customers', sum.aN, sum.aS, sum.aSInr, sum.aPInr)}{line('New admissions', sum.nN, sum.nS, sum.nSInr, sum.nPInr)}{line('Total', sum.aN + sum.nN, sum.aS + sum.nS, sum.aSInr + sum.nSInr, sum.aPInr + sum.nPInr, true)}</tbody></table>
        <p style={{ margin: '12px 0 0' }}>New admissions invoiced again: <b>{sum.nAgain}</b> · {rs(sum.nAgainInr)}. Short-billed invoices: <b>{sum.shortN}</b>{sum.shortN ? ` · ${rs(sum.shortInr)} less than full MRR` : ''}.</p>
        <p style={{ background: sum.noReason ? '#FFF3DC' : '#DFF6EB', color: sum.noReason ? '#8A5600' : '#12875A', borderRadius: 10, padding: '10px 12px', fontSize: 13, marginTop: 12 }}>{sum.noReason ? `${sum.noReason} not-sent or short-billed invoices have no reason yet. Add reasons in the tracker, or close anyway.` : 'Every unsent or short-billed invoice has a reason.'}</p>
        <h3 style={{ margin: '14px 0 4px', fontSize: 15 }}>When you confirm</h3>
        <ol style={{ paddingLeft: 18, lineHeight: 1.7, margin: 0 }}><li>Every student, amount, status, tick and reason is frozen into the Monthly register for {monthName}.</li><li>The {sum.nN} new admissions become Active customers.</li><li>{sum.nextName} opens fresh: ticks clear and the new admission list starts empty.</li></ol>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}><button type="button" style={{ background: '#fff', color: '#2A5BD6', border: '1px solid #DCE4F5' }} onClick={() => setOpen(false)}>Back to tracker</button><button type="button" style={{ background: '#2A5BD6', color: '#fff' }} disabled={busy} onClick={confirmClose}>{busy ? 'Closing…' : `Confirm and close ${monthName.split(' ')[0]}`}</button></div>
      </div></div>}</>;
}

export function MonthSelect({ months, value, base, label }: { months: { v: string; l: string }[]; value: string; base: string; label: string }) {
  const r = useRouter();
  return <label className="ix-pill" style={{ display: 'inline-flex', gap: 6 }}>{label}<select value={value} style={{ border: 0, background: 'none', font: 'inherit', color: 'inherit' }} onChange={(e) => r.push(`${base}?m=${e.target.value}`)}>{months.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></label>;
}
