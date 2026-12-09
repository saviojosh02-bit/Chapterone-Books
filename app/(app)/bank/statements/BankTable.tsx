'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/components/useApi';
import TxnDetail, { type TxnInfo } from '@/components/TxnDetail';
import { money, fmtDate } from '@/lib/format';
import { BANK_DEPOSIT_CATS, BANK_WITHDRAWAL_CATS } from '@/lib/labels';

export type BankRow = TxnInfo & { category: string | null; bank_account_id: number; split_unmapped: number | null };

export default function BankTable({ rows, month }: { rows: BankRow[]; month: string }) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [detail, setDetail] = useState<BankRow | null>(null);
  const [err, setErr] = useState('');
  const deposits = rows.filter((r) => r.amount > 0);
  async function classify(ids: number[], category: string | null) {
    setErr('');
    try { await api('/api/bank/deposits', { ids, category }); setSel(new Set()); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  const selDeposits = [...sel].filter((id) => deposits.some((d) => d.id === id));
  return (
    <>
      {err && <div className="notice err">{err}</div>}
      {selDeposits.length > 0 && (
        <div className="notice" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <strong>{selDeposits.length} deposit{selDeposits.length > 1 ? 's' : ''} selected</strong> — mark as:
          {Object.entries(BANK_DEPOSIT_CATS).map(([k, v]) => <button key={k} className="btn sm ghost" onClick={() => classify(selDeposits, k)}>{v}</button>)}
          <button className="btn sm ghost" onClick={() => classify(selDeposits, null)}>Clear</button>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead><tr>
            <th><input type="checkbox" aria-label="Select all deposits" checked={deposits.length > 0 && selDeposits.length === deposits.length}
              onChange={(e) => setSel(e.target.checked ? new Set(deposits.map((d) => d.id)) : new Set())} /></th>
            <th>Date</th><th>Description</th><th>Reference</th><th className="num">Withdrawal</th><th className="num">Deposit</th><th>Classification</th><th>Account</th>
          </tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8} className="empty">No transactions for this month. Import a statement to get started.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className={sel.has(r.id) ? 'sel' : ''}>
                <td>{r.amount > 0 && <input type="checkbox" aria-label={`Select deposit ${r.id}`} checked={sel.has(r.id)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(r.id); else s.delete(r.id); setSel(s); }} />}</td>
                <td className="nowrap">{fmtDate(r.txn_date)}</td>
                <td className="desc"><button className="linkbtn" style={{ textDecoration: 'none', fontWeight: 400, color: 'var(--ink)' }} title={r.description} onClick={() => setDetail(r)}>{r.description}</button></td>
                <td className="muted small">{r.reference}</td>
                <td className="num neg">{r.amount < 0 ? money(-r.amount) : ''}</td>
                <td className="num pos">{r.amount > 0 ? money(r.amount) : ''}</td>
                <td>{r.amount > 0 ? (
                  <select aria-label={`Classify deposit ${r.id}`} value={r.category ?? ''} onChange={(e) => classify([r.id], e.target.value || null)}>
                    <option value="">Not classified</option>
                    {Object.entries(BANK_DEPOSIT_CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                ) : r.category ? (
                  <span className={`pill ${r.category === 'card_settlement' && (r.split_unmapped ?? 0) > 0.004 ? 'warn' : 'ok'}`}>{BANK_WITHDRAWAL_CATS[r.category]}{r.category === 'card_settlement' && (r.split_unmapped ?? 0) > 0.004 ? ` · ${money(r.split_unmapped)} unlinked` : ''}</span>
                ) : <Link href={`/expenses?month=${month}&focus=bank-${r.id}`} className="pill warn" style={{ textDecoration: 'none' }}>Awaiting mapping</Link>}</td>
                <td className="muted small nowrap">{r.account}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detail && <TxnDetail t={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
