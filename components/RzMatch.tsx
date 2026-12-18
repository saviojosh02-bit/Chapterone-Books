import Link from 'next/link';
import type { RzStatus } from '@/lib/razorpay';

const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ml = (m: string) => `${MS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const N = (v: number) => Math.round(v).toLocaleString('en-IN');
const dueLabel = (d: string) => `5 ${MS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

/** Amber notes for anything still missing: a Razorpay report, a bank statement, or settlements that do not line up. */
export function RzFlags({ st, where }: { st: RzStatus[]; where: 'razorpay' | 'bank' }) {
  // One note per month that is still missing a file. Red once the 5th has passed, blue while it is still inside the 1st-5th window.
  const pend = st.filter((x) => x.st !== 'ok');
  const cur = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
  const rzLink = where === 'razorpay' ? 'Upload the report here' : <>Upload it in <Link href="/razorpay">Razorpay</Link></>;
  const bkLink = where === 'razorpay' ? <>Upload it in <Link href="/bank">Banking</Link></> : 'Upload it here';
  const note = (x: RzStatus) => {
    if (x.st === 'rz') return { t: where === 'razorpay' ? 'Razorpay report pending' : 'Bank credits waiting for the Razorpay report', d: <>the bank statement is in{x.bn ? ` (${x.bn} Razorpay credits, ₹${N(x.bAmt)})` : ''} but the Razorpay report is not. {rzLink} and they match automatically.</> };
    if (x.st === 'bank') return { t: where === 'razorpay' ? 'Bank statement pending' : 'Razorpay settlements waiting for a bank statement', d: <>{x.sn} Razorpay settlements, ₹{N(x.sAmt)}, have no bank statement yet. {bkLink} and they match automatically.</> };
    if (x.st === 'none') return { t: 'Nothing uploaded yet', d: <>neither the Razorpay report nor the bank statement is in. Upload both and they match automatically.</> };
    return { t: 'Settlements to check', d: <>{x.sn - x.matched} of {x.sn} settlements not found in the bank{x.bn !== x.sn ? `, bank shows ${x.bn} Razorpay credits` : ''}.</> };
  };
  if (!pend.length) {
    return <div className="rzfl"><div className="fl blue"><i>i</i><div><b>All months are updated</b><span>{ml(cur)} will need its Razorpay report and bank statement once the month closes.</span></div></div></div>;
  }
  return (
    <div className="rzfl">
      {pend.map((x) => { const n = note(x); const red = x.late; return (
        <div key={x.m} className={`fl ${red ? 'red' : 'blue'}`}><i>!</i><div>{red && <em className="imp">IMPORTANT · OVERDUE</em>}<b>{ml(x.m)} · {n.t}</b><span>{n.d}</span></div></div>); })}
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
