import { money, pct } from './format';
/** "actual · variance · % achieved" cells for a figure that may have a target. */
export function TargetCells({ actual, target, actualVsTarget }: { actual: number; target: number | null; actualVsTarget?: number }) {
  const a = actualVsTarget ?? actual;
  return (<>
    <td className="num">{money(actual)}</td>
    <td className="num">{target != null ? money(target) : '—'}</td>
    <td className={`num ${target != null ? (a - target >= 0 ? 'pos' : 'neg') : ''}`}>{target != null ? money(a - target) : '—'}</td>
    <td className="num">{target != null && target > 0 ? pct(a / target) : '—'}</td>
  </>);
}
