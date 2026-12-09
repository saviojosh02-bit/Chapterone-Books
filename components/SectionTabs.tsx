'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

/** Pill tabs that group related pages (Revenue | Expenses, Banking sections). */
export default function SectionTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const q = month ? `?month=${month}` : '';
  return (
    <nav className="pilltabs" aria-label="Section">
      {tabs.map((t) => (
        <Link key={t.href} href={`${t.href}${q}`} className={path === t.href ? 'active' : ''}>{t.label}</Link>
      ))}
    </nav>
  );
}
