'use client';
import { useState } from 'react';
import { api } from '@/components/useApi';

/** Danger zone: wipe all entered numbers so the books can be re-entered from scratch. */
export default function ClearData() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  async function go() {
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ counts: Record<string, number> }>('/api/settings/clear-data', { confirm: text });
      const n = Object.values(r.counts).reduce((a, b) => a + b, 0);
      setMsg({ t: 'ok', m: `All data cleared (${n} records deleted). You can start entering fresh figures.` });
      setOpen(false); setText('');
    } catch (e) { setMsg({ t: 'err', m: (e as Error).message }); }
    setBusy(false);
  }
  return (
    <div className="card section danger-zone">
      <h2>Clear all entered data</h2>
      <p className="muted" style={{ margin: '6px 0 12px', maxWidth: '70ch' }}>
        Deletes every revenue entry, imported bank and card statement, mapping, accrued expense and settlement. Logins, entities, verticals,
        departments, categories, bank accounts and cards are kept. This cannot be undone.
      </p>
      {msg && <div className={`notice ${msg.t}`}>{msg.m}</div>}
      {!open ? <button className="btn danger" type="button" onClick={() => setOpen(true)}>Clear all data…</button> : (
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field"><label htmlFor="cd-confirm">Type DELETE to confirm</label>
            <input id="cd-confirm" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></div>
          <button className="btn danger" type="button" disabled={text !== 'DELETE' || busy} onClick={go}>{busy ? 'Deleting…' : 'Delete everything'}</button>
          <button className="btn ghost" type="button" onClick={() => { setOpen(false); setText(''); }}>Cancel</button>
        </div>
      )}
    </div>
  );
}
