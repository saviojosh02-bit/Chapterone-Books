'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { addMonths, monthLabel } from '@/lib/months';

export default function MonthPicker({ month }: { month: string }) {
  const router = useRouter(); const path = usePathname(); const sp = useSearchParams();
  function go(m: string) {
    const p = new URLSearchParams(sp.toString()); p.set('month', m);
    router.push(`${path}?${p.toString()}`);
  }
  return (
    <div className="toolbar" aria-label="Reporting month">
      <button className="btn ghost sm" onClick={() => go(addMonths(month, -1))} aria-label="Previous month">‹</button>
      <input type="month" value={month} onChange={(e) => e.target.value && go(e.target.value)} aria-label="Month" style={{ width: 160 }} />
      <button className="btn ghost sm" onClick={() => go(addMonths(month, 1))} aria-label="Next month">›</button>
      <span className="muted small">{monthLabel(month)}</span>
    </div>
  );
}
