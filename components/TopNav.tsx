'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import PlusButton from './PlusButton';
import { wsForPath } from '@/lib/workspaces';

/** Header: the module pills, plus the statement-import action on pages that have one. */
export default function TopNav({ user, awaiting }: { user: { name: string; email: string; role: string }; awaiting: number }) {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const q = month ? `?month=${month}` : '';
  const on = (m: string[]) => m.some((p) => path === p || path.startsWith(p + '/'));
  const ws = wsForPath(path);
  return (
    <header className="tn">
      <nav className="tn-nav" aria-label="Main menu">
        {ws.nav.map((n) => (
          <Link key={n.href} href={`${n.href}${n.keepMonth ? q : ''}`} className={on(n.match) ? 'on' : ''} aria-current={on(n.match) ? 'page' : undefined}>{n.label}</Link>
        ))}
      </nav>
      <div className="tn-act">
        {ws.key === 'finance' && <PlusButton />}
        {path.startsWith('/expenses') && <Link href="/bank" className="tn-pill" title="Withdrawals awaiting mapping" aria-label={`${awaiting} withdrawals awaiting mapping`}>
          <Icon name="expenses" size={16} /><span>{awaiting}</span>
        </Link>}
      </div>
    </header>
  );
}
