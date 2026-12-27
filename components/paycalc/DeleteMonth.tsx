'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Permanently delete one working month and all its rows. Admin only (the server enforces it too). You must type the month name to confirm. */
export default function DeleteMonth({ month, label, rows }: { month: string; label: string; rows: number }) {
  const r = useRouter();
  const [busy, setBusy] = useState(false);
  async function del() {
    const typed = prompt(`Delete ${label} permanently?\n\nThis removes ${rows ? rows + ' rows' : 'its totals'} for ${label} and cannot be undone. Closed months are frozen history, so consider keeping them.\n\nType ${label} to confirm:`);
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== label.toLowerCase()) { alert('That did not match, so nothing was deleted.'); return; }
    setBusy(true);
    const res = await fetch('/api/paycalc/month', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'delete', month }) });
    setBusy(false);
    if (!res.ok) { alert((await res.json().catch(() => ({}))).error ?? 'Could not delete'); return; }
    r.refresh();
  }
  return <button className="pc-x" style={{ width: 'auto', padding: '0 8px', marginLeft: 10, color: 'var(--bad)' }} disabled={busy} onClick={del} title={`Delete ${label}`}>Delete</button>;
}
