'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import PlusButton from './PlusButton';
import ThemeToggle from './ThemeToggle';
import { wsForPath } from '@/lib/workspaces';

/** Finance: logo, the sections as pills across the top, then the + button, Settings and Sign out. Other workspaces keep the left rail and only get the action buttons here. */
export default function TopNav({ awaiting }: { user?: { name: string; email: string; role: string }; awaiting: number }) {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const ws = wsForPath(path);
  const wd = path.startsWith('/expenses');
  const on = (m: string[]) => m.some((p) => path === p || path.startsWith(p + '/'));
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }
  const fin = ws.key === 'finance';
  const pill = wd && (
    <Link href="/bank" className="tn-pill" title="Withdrawals awaiting mapping" aria-label={`${awaiting} withdrawals awaiting mapping`}>
      <Icon name="expenses" size={16} /><span>{awaiting}</span>
    </Link>
  );
  if (!fin) {
    return (
      <header className="tn tn-solo">
        <div className="tn-act">{pill}</div>
      </header>
    );
  }
  return (
    <header className="tn tn-fin">
      <Link href="/workspaces" className="tn-logo" aria-label="Chapterone Academy: all workspaces" title="All workspaces">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-white.png" alt="" />
      </Link>
      <nav className="tn-nav" aria-label="Finance sections">
        {ws.nav.map((n) => {
          const cur = on(n.match);
          return <Link key={n.href} href={`${n.href}${n.keepMonth && month ? `?month=${month}` : ''}`} className={cur ? 'on' : ''} aria-current={cur ? 'page' : undefined}>{n.label}</Link>;
        })}
      </nav>
      <div className="tn-act">
        <PlusButton />
        {pill}
        <ThemeToggle variant="circle" />
        <Link href="/settings" className={`circle ${path.startsWith('/settings') ? 'on' : ''}`} title="Settings" aria-label="Settings"><Icon name="settings" size={16} /></Link>
        <button type="button" className="circle" title="Sign out" aria-label="Sign out" onClick={signOut}><Icon name="logout" size={16} /></button>
      </div>
    </header>
  );
}
