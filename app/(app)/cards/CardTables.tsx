'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/components/useApi';
import TxnDetail, { type TxnInfo } from '@/components/TxnDetail';
import { money, fmtDate } from '@/lib/format';

export type CardRow = TxnInfo & { txn_type: 'purchase' | 'refund' | 'payment'; category: string | null; settled: number; allocs: string | null };

export default function CardTables({ rows, month }: { rows: CardRow[]; month: string }) {
  const router = useRouter(); const [detail, setDetail] = useState<CardRow | null>(null); const [err, setErr] = useState('');
  async function setType(id: number, t: string) {
    try { await api('/api/cards/type', { id, txn_type: t }); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  const section = (type: CardRow['txn_type'], title: string, note: string) => {
    const rs = rows.filter((r) => r.txn_type === type);
    const total = rs.reduce((s, r) => s + r.amount, 0);
    return (
      <div className="card section">
        <div className="card-head"><div><h2>{title}</h2><div className="muted small">{note}</div></div><span className="pill">{rs.length} · {money(total)}</span></div>
        <div className="table-wrap"><table>
          <thead><tr><th>Date</th><th>Description</th><th>Reference</th><th className="num">Amount</th>
            {type !== 'payment' && <><th>Mapping</th><th className="num">Settled from bank</th></>}<th>Card</th>{type !== 'purchase' && <th>Type</th>}</tr></thead>
          <tbody>
            {rs.length === 0 && <tr><td colSpan={8} className="empty">None this month.</td></tr>}
            {rs.map((r) => (
              <tr key={r.id}>
                <td className="nowrap">{fmtDate(r.txn_date)}</td>
                <td className="desc"><button className="linkbtn" style={{ textDecoration: 'none', fontWeight: 400, color: 'var(--ink)' }} title={r.description} onClick={() => setDetail(r)}>{r.description}</button></td>
                <td className="muted small">{r.reference}</td>
                <td className="num">{money(r.amount)}</td>
                {type !== 'payment' && <>
                  <td>{r.category === 'operating' ? <span className="pill ok" title={r.allocs ?? ''}>{r.allocs ?? 'Mapped'}</span>
                    : r.category === 'non_operating' ? <span className="pill grey">Non-operating</span>
                    : <Link className="pill warn" style={{ textDecoration: 'none' }} href={`/expenses?month=${month}&focus=card-${r.id}`}>Awaiting mapping</Link>}</td>
                  <td className="num">{r.settled ? <span className={Math.abs(r.settled) + 0.004 >= r.amount ? 'pos' : ''}>{money(Math.abs(r.settled))}</span> : <span className="muted">—</span>}</td>
                </>}
                <td className="muted small nowrap">{r.account}</td>
                {type !== 'purchase' && <td><select aria-label={`Type for ${r.id}`} value={r.txn_type} onChange={(e) => setType(r.id, e.target.value)}><option value="refund">Refund</option><option value="payment">Payment</option></select></td>}
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
    );
  };
  return (<>
    {err && <div className="notice err">{err}</div>}
    {section('purchase', 'Purchases', 'Count toward accrued expense in the accrual month you map them to.')}
    {section('refund', 'Refunds', 'Reduce accrued expense when mapped.')}
    {section('payment', 'Payments', 'Bill payments as shown on the card statement. The matching bank withdrawal is linked in Expenses → Card settlements.')}
    {detail && <TxnDetail t={detail} onClose={() => setDetail(null)} />}
  </>);
}
