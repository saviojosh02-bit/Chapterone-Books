import Link from 'next/link';
import { fmt, monthShort } from '@/lib/paycalc';
import type { Matrix } from '@/lib/projects';

/** Month-by-month allocation table. A dagger marks cells that include an equal split made where the source listed several areas for one amount. */
export default function AllocTable({ m, first, linkBase, empty }: { m: Matrix; first: string; linkBase?: string; empty: string }) {
  if (!m.rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="pc-wrap"><table className="ppl-t pc-plain">
      <thead><tr><th>{first}</th>{m.months.map((x) => <th key={x} className="rt">{monthShort(x)}</th>)}<th className="rt">Total</th></tr></thead>
      <tbody>{m.rows.map((r) => <tr key={r.key}>
        <td>{linkBase ? <Link href={`${linkBase}/${encodeURIComponent(r.key)}`}><b>{r.key}</b></Link> : <b>{r.key}</b>}{r.sub && <small className="muted"> → {r.sub}</small>}</td>
        {m.months.map((x) => <td key={x} className="rt">{fmt(r.by[x])}{r.est[x] ? <sup title="Includes an equal split across areas">†</sup> : null}</td>)}
        <td className="rt"><b>{fmt(r.total)}</b></td></tr>)}</tbody>
      <tfoot><tr><td><b>Total</b></td>{m.months.map((x) => <td key={x} className="rt">{fmt(m.colTotal[x])}</td>)}<td className="rt"><b>{fmt(m.grand)}</b></td></tr></tfoot>
    </table></div>
  );
}
