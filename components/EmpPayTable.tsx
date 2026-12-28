import { fmt } from '@/lib/paycalc';
import type { Pay } from '@/lib/empPay';

const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const R = (n: number) => (n ? fmt(Math.round(n)) : '–');
const nextM = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };

/** The month-wise payroll table used on the Overview and the Employee dashboard, for one person.
 *  `yearless` shows month names only (used when a financial year is already chosen above it). */
export default function EmpPayTable({ pay, yearless }: { pay: Pay[]; yearless?: boolean }) {
  if (!pay.length) return <div className="muted small">No payroll in the register for this person in this period.</div>;
  const lab = (m: string) => (yearless ? MN[Number(m.slice(5)) - 1] : `${MN[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`);
  const K = ['ctc', 'gross', 'tds', 'ret', 'erpf', 'epf', 'pt', 'lwf', 'other', 'bonus', 'relret', 'net', 'released'] as const;
  const T = Object.fromEntries(K.map((k) => [k, pay.reduce((t, r) => t + r[k], 0)])) as Record<(typeof K)[number], number>;
  return (
    <div className="pc-wrap"><table className="ppl-t pc-plain dash-tbl"><thead><tr><th>Month</th><th className="rt">Employer CTC</th><th className="rt">Gross payroll</th><th className="rt">TDS</th><th className="rt">Retention</th><th className="rt">Employer PF</th><th className="rt">Employee PF</th><th className="rt">Professional tax</th><th className="rt">Labour welfare fund</th><th className="rt">Other deductions</th><th className="rt">Bonus</th><th className="rt">Retention release</th><th className="rt">Net payable</th><th>Net payable month</th><th className="rt">Net payable released</th></tr></thead>
      <tbody>{pay.map((r) => <tr key={r.m}><td><b>{lab(r.m)}</b></td><td className="rt">{R(r.ctc)}</td><td className="rt">{R(r.gross)}</td><td className="rt">{R(r.tds)}</td><td className="rt">{R(r.ret)}</td><td className="rt">{R(r.erpf)}</td><td className="rt">{R(r.epf)}</td><td className="rt">{R(r.pt)}</td><td className="rt">{R(r.lwf)}</td><td className="rt">{R(r.other)}</td><td className="rt">{R(r.bonus)}</td><td className="rt">{R(r.relret)}</td><td className="rt"><b>{R(r.net)}</b></td><td>{lab(nextM(r.m))}</td>
        <td className="rt">{r.released > 0 ? <>{R(r.released)}{r.net - r.released > 1 && <small className="muted" style={{ display: 'block' }}>{R(r.net - r.released)} to map</small>}</> : <span className="muted small">Not mapped yet</span>}</td></tr>)}</tbody>
      <tfoot><tr><td><b>Total</b></td>{(['ctc', 'gross', 'tds', 'ret', 'erpf', 'epf', 'pt', 'lwf', 'other', 'bonus', 'relret'] as const).map((k) => <td key={k} className="rt">{R(T[k])}</td>)}<td className="rt"><b>{R(T.net)}</b></td><td /><td className="rt">{R(T.released)}</td></tr></tfoot>
    </table></div>
  );
}
