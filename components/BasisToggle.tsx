import Link from 'next/link';

/** Accrual | Cash segmented switch; keeps every other query parameter. */
export default function BasisToggle({ basis, path, params }: { basis: 'accrual' | 'cash'; path: string; params: Record<string, string | undefined> }) {
  const href = (b: string) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== 'basis') p.set(k, v);
    p.set('basis', b);
    return `${path}?${p.toString()}`;
  };
  return (
    <div className="segmented" role="group" aria-label="Basis">
      <Link href={href('accrual')} className={basis === 'accrual' ? 'on' : ''} aria-pressed={basis === 'accrual'} scroll={false}>Accrual</Link>
      <Link href={href('cash')} className={basis === 'cash' ? 'on' : ''} aria-pressed={basis === 'cash'} scroll={false}>Cash</Link>
    </div>
  );
}
