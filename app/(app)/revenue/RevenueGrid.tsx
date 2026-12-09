'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/components/useApi';
import { money, pct } from '@/lib/format';

type Cell = string; // '' = not entered
type Row = { entity_id: number; entity: string; bu_id: number; bu: string; invoices_raised: Cell; cash_received: Cell; billing_target: Cell; collection_target: Cell; updated?: string };
const FIELDS = ['invoices_raised', 'cash_received', 'billing_target', 'collection_target'] as const;

export default function RevenueGrid({ month, initial }: { month: string; initial: Row[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const key = (r: Row) => `${r.entity_id}-${r.bu_id}`;
  const orig = useMemo(() => new Map(initial.map((r) => [key(r), r])), [initial]);
  const dirty = rows.filter((r) => FIELDS.some((f) => r[f] !== orig.get(key(r))?.[f]));

  function set(i: number, f: typeof FIELDS[number], v: string) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [f]: v.replace(/[₹,\s]/g, '') } : r)));
  }
  async function save() {
    setBusy(true); setMsg(null);
    try {
      for (const r of dirty) for (const f of FIELDS) if (r[f] !== '' && !Number.isFinite(Number(r[f]))) throw new Error(`${r.entity} / ${r.bu}: “${r[f]}” is not a number`);
      await api('/api/revenue', { month, rows: dirty.map((r) => Object.fromEntries([['entity_id', r.entity_id], ['bu_id', r.bu_id], ...FIELDS.map((f) => [f, r[f] === '' ? null : Number(r[f])])])) });
      setMsg({ t: 'ok', m: `Saved ${dirty.length} row${dirty.length === 1 ? '' : 's'}.` });
      router.refresh();
    } catch (e) { setMsg({ t: 'err', m: (e as Error).message }); }
    setBusy(false);
  }
  const n = (v: Cell) => (v === '' ? 0 : Number(v) || 0);
  const tot = (f: typeof FIELDS[number]) => rows.reduce((s, r) => s + n(r[f]), 0);
  const anyEntered = (f: typeof FIELDS[number]) => rows.some((r) => r[f] !== '');
  let lastEntity = '';

  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Monthly entry</h2><div className="muted small">Leave a box blank for <em>Not entered</em>. Type 0 for an entered ₹0. Targets are optional.</div></div>
        <div className="toolbar">
          {dirty.length > 0 && <span className="pill sky">{dirty.length} unsaved</span>}
          <button className="btn ghost" disabled={!dirty.length || busy} onClick={() => setRows(initial)}>Discard</button>
          <button className="btn" disabled={!dirty.length || busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </div>
      {msg && <div className={`notice ${msg.t}`}>{msg.m}</div>}
      <div className="table-wrap">
        <table>
          <thead><tr>
            <th>Entity</th><th>Business unit</th><th className="num">Invoices raised (accrual)</th><th className="num">Cash received</th>
            <th className="num">Billing target</th><th className="num">Collection target</th><th className="num">Billing %</th><th className="num">Collection %</th><th>Status</th>
          </tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const showEntity = r.entity !== lastEntity; lastEntity = r.entity;
              const o = orig.get(key(r))!;
              const entered = r.invoices_raised !== '' || r.cash_received !== '';
              return (
                <tr key={key(r)}>
                  <td style={{ fontWeight: 700, color: 'var(--navy)' }}>{showEntity ? r.entity : ''}</td>
                  <td>{r.bu}</td>
                  {FIELDS.map((f) => (
                    <td key={f} className="num">
                      <input aria-label={`${r.entity} ${r.bu} ${f.replace('_', ' ')}`} inputMode="decimal"
                        className={`amt ${r[f] === '' ? 'empty' : ''} ${r[f] !== o[f] ? 'dirty' : ''}`}
                        placeholder="Not entered" value={r[f]} onChange={(e) => set(i, f, e.target.value)} />
                    </td>
                  ))}
                  <td className="num">{r.billing_target !== '' && n(r.billing_target) > 0 && r.invoices_raised !== '' ? pct(n(r.invoices_raised) / n(r.billing_target)) : '—'}</td>
                  <td className="num">{r.collection_target !== '' && n(r.collection_target) > 0 && r.cash_received !== '' ? pct(n(r.cash_received) / n(r.collection_target)) : '—'}</td>
                  <td>{entered ? <span className="pill ok">Entered</span> : <span className="pill grey">Not entered</span>}</td>
                </tr>
              );
            })}
            <tr className="total">
              <td colSpan={2}>Total</td>
              {FIELDS.map((f) => <td key={f} className="num">{anyEntered(f) ? money(tot(f)) : '—'}</td>)}
              <td className="num">{tot('billing_target') > 0 ? pct(rows.filter(r => r.billing_target !== '').reduce((s, r) => s + n(r.invoices_raised), 0) / tot('billing_target')) : '—'}</td>
              <td className="num">{tot('collection_target') > 0 ? pct(rows.filter(r => r.collection_target !== '').reduce((s, r) => s + n(r.cash_received), 0) / tot('collection_target')) : '—'}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
