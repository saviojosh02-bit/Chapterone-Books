import Link from 'next/link';
import type { RzStatus } from '@/lib/razorpay';

const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ml = (m: string) => `${MS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const N = (v: number) => Math.round(v).toLocaleString('en-IN');
const dueLabel = (d: string) => `5 ${MS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

/** Amber notes for anything still missing: a Razorpay report, a bank statement, or settlements that do not line up. */
export function RzFlags({ st: all, where }: { st: RzStatus[]; where: 'razorpay' | 'bank' }) {
  // Only the month just closed is flagged, from the 1st of the current month; it disappears once uploaded and matched.
  const lastM = all.length ? all.map((x) => x.m).sort().at(-1) : undefined;
  const st = all.filter((x) => x.m === lastM);
  const by = (k: RzStatus['st']) => st.filter((x) => x.st === k);
  const bank = by('bank'), rz = by('rz'), none = by('none'), chk = by('check');
  if (!bank.length && !rz.length && !none.length && !chk.length) return null;
  const list = (xs: RzStatus[]) => xs.map((x) => ml(x.m)).join(', ');
  const day = +new Date().toLocaleString('en-CA', { timeZone: 'Asia/Kolkata', day: 'numeric' });
  const urgent = day > 5; // 1st to 5th: normal reminder; after the 5th still missing: red, important
  const due = '';
  const cls = urgent ? 'fl red' : 'fl';
  const tag = urgent ? <em className="imp">IMPORTANT · OVERDUE</em> : null;
  return (
    <div className="rzfl">
      {bank.length > 0 && <div className={cls}><i>!</i><div>{tag}<b>{where === 'razorpay' ? 'Bank statement pending' : 'Razorpay settlements waiting for a bank statement'}</b>
        <span>{list(bank)}: {bank.reduce((a, x) => a + x.sn, 0)} Razorpay settlements, ₹{N(bank.reduce((a, x) => a + x.sAmt, 0))}, have no bank statement yet. {where === 'razorpay' ? <>Upload it in <Link href="/bank">Banking</Link></> : 'Upload it here'} and they match automatically.{due}</span></div></div>}
      {rz.length > 0 && <div className={cls}><i>!</i><div>{tag}<b>{where === 'razorpay' ? 'Razorpay report pending' : 'Bank credits waiting for the Razorpay report'}</b>
        <span>{list(rz)}: the bank statement is in{rz.some((x) => x.bn) ? ` (${rz.reduce((a, x) => a + x.bn, 0)} Razorpay credits, ₹${N(rz.reduce((a, x) => a + x.bAmt, 0))})` : ''} but the Razorpay report is not. {where === 'razorpay' ? 'Upload the report here' : <>Upload it in <Link href="/razorpay">Razorpay</Link></>} and they match automatically.{due}</span></div></div>}
      {none.length > 0 && <div className={cls}><i>!</i><div>{tag}<b>Nothing uploaded yet</b><span>{list(none)}: neither the Razorpay report nor the bank statement is in.{due}</span></div></div>}
      {chk.length > 0 && <div className={cls}><i>!</i><div>{tag}<b>Settlements to check</b>
        <span>{chk.map((x) => `${ml(x.m)}: ${x.sn - x.matched} of ${x.sn} settlements not found in the bank${x.bn !== x.sn ? `, bank shows ${x.bn} Razorpay credits` : ''}`).join('; ')}.</span></div></div>}
    </div>
  );
}

export function RzMatchCard({ st, months }: { st: RzStatus[]; months?: string[] }) {
  const rows = months ? st.filter((x) => months.includes(x.m)) : st;
  const label: Record<RzStatus['st'], string> = { ok: 'Matched', check: 'Check', bank: 'Bank statement pending', rz: 'Razorpay report pending', none: 'Nothing uploaded' };
  return (
    <div className="card" id="rzm2">
      <div className="rv2-h"><span className="rv2-ic">⇄</span><h2>Settlements matched to bank</h2></div>
      <div className="table-wrap"><table>
        <thead><tr><th>Month</th><th>Razorpay settlements</th><th>Amount</th><th>Bank credits</th><th>Razorpay report</th><th>Bank statement</th><th>Due by</th><th>Status</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={8} className="muted" style={{ textAlign: 'left' }}>No months due in this period</td></tr>}
          {rows.map((x) => (
            <tr key={x.m}><td>{ml(x.m)}</td><td>{x.rz ? x.sn : '—'}</td><td>{x.rz ? N(x.sAmt) : '—'}</td><td>{x.bn ? `${x.bn} · ${N(x.bAmt)}` : '—'}</td>
              <td>{x.rz ? 'Uploaded' : <span className="muted">Not uploaded</span>}</td><td>{x.bank ? 'Uploaded' : <span className="muted">Not uploaded</span>}</td>
              <td><span className={x.late ? 'late' : ''}>{dueLabel(x.due)}{x.late ? ' · overdue' : ''}</span></td>
              <td><span className={`rzc ${x.st === 'ok' ? 'ok' : 'w'}`}>{x.st === 'ok' ? `All ${x.sn} matched` : label[x.st]}</span></td></tr>
          ))}
        </tbody></table></div>
    </div>
  );
}
