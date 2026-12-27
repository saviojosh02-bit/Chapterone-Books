'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Start / approve / close / reopen a working month. Admin only (the server enforces it too). */
export default function MonthActions({ month, state, drafts, canStart }: { month: string; state: 'Open' | 'Closed' | null; drafts: number; canStart: boolean }) {
  const r = useRouter();
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  async function go(action: string, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true); setMsg('');
    const res = await fetch('/api/paycalc/month', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, month }) });
    setBusy(false);
    if (!res.ok) { setMsg((await res.json().catch(() => ({}))).error ?? 'Failed'); return; }
    r.refresh();
  }
  return (
    <div className="pc-actions">
      {state === null && canStart && <button className="btn" disabled={busy} onClick={() => go('start')}>Start this month</button>}
      {state === 'Open' && <>
        {drafts > 0 && <button className="btn ghost" disabled={busy} onClick={() => go('approve-drafts', `Approve all ${drafts} rows still in Draft?`)}>Approve all drafts ({drafts})</button>}
        <button className="btn" disabled={busy} onClick={() => go('close', 'Close this month and move it to history? Rows become read-only.')}>Close month</button>
      </>}
      {state === 'Closed' && <button className="btn ghost" disabled={busy} onClick={() => go('reopen', 'Reopen this month for changes?')}>Reopen</button>}
      {msg && <span className="small" style={{ color: 'var(--bad)' }}>{msg}</span>}
    </div>
  );
}
