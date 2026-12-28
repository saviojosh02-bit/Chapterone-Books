'use client';
import { useRef, useTransition, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';

/** Filter bar that updates the list the moment anything changes: dropdowns at once, typing after a short pause.
 *  It rewrites the page's own query string without a reload, so the search box keeps focus while you type. */
export default function LiveFilters({ children, className, keep = {} }: { children: ReactNode; className?: string; keep?: Record<string, string> }) {
  const router = useRouter(), path = usePathname();
  const [busy, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const apply = (f: HTMLFormElement) => {
    const p = new URLSearchParams(keep);
    new FormData(f).forEach((v, k) => { if (typeof v === 'string') p.set(k, v); });
    start(() => router.replace(`${path}?${p.toString()}`, { scroll: false }));
  };
  return (
    <form
      method="get" className={className} style={{ margin: 0, opacity: busy ? 0.85 : 1 }}
      onSubmit={(e) => { e.preventDefault(); apply(e.currentTarget); }}
      onChange={(e) => {
        const f = e.currentTarget, t = e.target as unknown as HTMLInputElement;
        if (timer.current) clearTimeout(timer.current);
        if (t.tagName === 'INPUT') timer.current = setTimeout(() => apply(f), 250); else apply(f);
      }}
    >
      {children}
      <noscript><button className="btn ghost sm" type="submit">Filter</button></noscript>
    </form>
  );
}
