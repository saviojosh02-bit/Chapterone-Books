'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type P = { sid: string; name: string; sub: string };

/** Search box with a dropdown that shows five people and scrolls for the rest. */
export default function EmployeePicker({ people, initial }: { people: P[]; initial?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial ?? '');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const hits = useMemo(() => {
    const t = q.replace(/\s*\(E-[^)]*\)\s*$/, '').trim().toLowerCase();
    return t ? people.filter((p) => `${p.name} ${p.sid}`.toLowerCase().includes(t)) : people;
  }, [q, people]);
  useEffect(() => {
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);
  useEffect(() => { list.current?.children[hi]?.scrollIntoView({ block: 'nearest' }); }, [hi]);
  const go = (p: P) => { setOpen(false); setQ(`${p.name} (${p.sid})`); router.push(`/people/overview?emp=${p.sid}`); };
  return (
    <div className="emp-pick-box" ref={box}>
      <input
        value={q} autoComplete="off" role="combobox" aria-expanded={open} aria-label="Search an employee"
        placeholder="Search an employee to see their payroll"
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(-1); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi((h) => Math.min(hits.length - 1, h + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
          else if (e.key === 'Escape') setOpen(false);
          else if (e.key === 'Enter') {
            e.preventDefault();
            if (hi >= 0 && hits[hi]) go(hits[hi]);
            else if (hits.length === 1) go(hits[0]);
            else if (q.trim()) { setOpen(false); router.push(`/people/overview?q=${encodeURIComponent(q.trim())}`); }
          }
        }}
      />
      {open && (
        <ul className="emp-drop" ref={list} role="listbox">
          {hits.map((p, i) => (
            <li key={p.sid} role="option" aria-selected={i === hi} className={i === hi ? 'hi' : ''} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); go(p); }}>
              <b>{p.name}</b><small>{p.sid}{p.sub ? ` · ${p.sub}` : ''}</small>
            </li>
          ))}
          {!hits.length && <li className="none">No employee matches</li>}
        </ul>
      )}
    </div>
  );
}
