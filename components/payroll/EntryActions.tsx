'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function EntryActions({ month, drafts, missing }: { month: string; drafts: number; missing: number }) {
  const r = useRouter(); const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  async function go(action: string, ask?: string) {
    if (ask && !confirm(ask)) return; setBusy(true); setMsg('');
    const res = await fetch('/api/payroll/entry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, month }) });
    setBusy(false); const j = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(j.error ?? 'Failed'); return; } r.refresh();
  }
  return <div className="pc-actions">
    {missing > 0 && <button className="btn ghost" disabled={busy} onClick={() => go('build')}>Create {missing} missing {missing === 1 ? 'entry' : 'entries'} from approved calculation</button>}
    {drafts > 0 && <button className="btn" disabled={busy} onClick={() => go('approve-all', `Approve all ${drafts} draft payroll entries? Approved entries are frozen; payment status and pay dates stay editable.`)}>Approve all drafts ({drafts})</button>}
    {msg && <span className="small" style={{ color: 'var(--bad)' }}>{msg}</span>}
  </div>;
}
