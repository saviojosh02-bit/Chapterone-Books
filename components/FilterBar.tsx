'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export type FilterDef = { name: string; label: string; options: { value: string; label: string }[]; allLabel?: string; current?: string };
export default function FilterBar({ filters }: { filters: FilterDef[] }) {
  const router = useRouter(); const path = usePathname(); const sp = useSearchParams();
  function set(name: string, value: string) {
    const p = new URLSearchParams(sp.toString());
    if (value) p.set(name, value); else p.delete(name);
    if (name === 'fy') { p.delete('q'); }
    router.push(`${path}?${p.toString()}`);
  }
  return (
    <div className="row">
      {filters.map((f) => (
        <div className="field" key={f.name}>
          <label htmlFor={`f-${f.name}`}>{f.label}</label>
          <select id={`f-${f.name}`} value={sp.get(f.name) ?? f.current ?? ''} onChange={(e) => set(f.name, e.target.value)}>
            {f.allLabel !== undefined && <option value="">{f.allLabel}</option>}
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}
