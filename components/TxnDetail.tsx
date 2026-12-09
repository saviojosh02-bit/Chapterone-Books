'use client';
import { money, fmtDate } from '@/lib/format';
export type TxnInfo = { id: number; txn_date: string; orig_date: string; description: string; reference: string; orig_amount: string; amount: number; raw: Record<string, unknown>; source_row: number | null; filename: string | null; account: string };
export default function TxnDetail({ t, onClose, children }: { t: TxnInfo; onClose: () => void; children?: React.ReactNode }) {
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer" role="dialog" aria-label="Transaction detail">
        <button className="btn ghost sm close" onClick={onClose}>Close</button>
        <div className="eyebrow">Transaction #{t.id}</div>
        <h2 style={{ marginBottom: 6 }}>{money(t.amount)}</h2>
        <div className="muted">{t.description}</div>
        <dl className="kv">
          <dt>Account</dt><dd>{t.account}</dd>
          <dt>Date</dt><dd>{fmtDate(t.txn_date)} <span className="muted">(statement: {t.orig_date || '—'})</span></dd>
          <dt>Reference</dt><dd>{t.reference || '—'}</dd>
          <dt>Statement amount</dt><dd>{t.orig_amount || '—'}</dd>
          <dt>Source</dt><dd>{t.filename ? `${t.filename}, row ${t.source_row}` : 'Manual'}</dd>
        </dl>
        {children}
        <details className="mt"><summary>Original statement row</summary>
          <table className="small mt"><tbody>{Object.entries(t.raw || {}).map(([k, v]) => <tr key={k}><td className="muted">{k}</td><td>{String(v)}</td></tr>)}</tbody></table>
        </details>
      </div>
    </div>
  );
}
