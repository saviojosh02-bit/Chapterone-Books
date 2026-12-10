'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import PlusButton from './PlusButton';

const NAV = [
  { href: '/overview', label: 'Overview', match: ['/overview'] },
  { href: '/revenue', label: 'Revenue', match: ['/revenue'] },
  { href: '/expenses', label: 'Expenses', match: ['/expenses'] },
  { href: '/bank', label: 'Banking', match: ['/bank', '/cards'] },
  { href: '/payroll', label: 'Payroll', match: ['/payroll'] },
  { href: '/wallet', label: 'Wallet', match: ['/wallet'] },
  { href: '/reports', label: 'Reports', match: ['/reports'] },
];

/** Header: greeting, pill navigation and round action buttons. */
export default function TopNav({ user, awaiting }: { user: { name: string; email: string; role: string }; awaiting: number }) {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const q = month ? `?month=${month}` : '';
  const on = (m: string[]) => m.some((p) => path === p || path.startsWith(p + '/'));
  const first = (user.name || user.email.split('@')[0]).split(' ')[0];
  // the shared workspace login is the company itself, so greet it by its full name
  const name = /chapterone/i.test(user.name || '') ? user.name : first.charAt(0).toUpperCase() + first.slice(1);
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }
  return (
    <header className="tn">
      <Link href="/overview" className="tn-hello" aria-label="Chapterone Books home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="tn-logo"><img src="/logo-navy.png" alt="Chapterone Academy" /></span>
        <span>Hello, {name}</span>
      </Link>
      <nav className="tn-nav" aria-label="Main menu">
        {NAV.map((n) => (
          <Link key={n.href} href={`${n.href}${['/overview', '/reports'].includes(n.href) ? q : ''}`} className={on(n.match) ? 'on' : ''} aria-current={on(n.match) ? 'page' : undefined}>{n.label}</Link>
        ))}
      </nav>
      <div className="tn-act">
        <PlusButton />
        {path.startsWith('/expenses') && <Link href="/bank" className="tn-pill" title="Withdrawals awaiting mapping" aria-label={`${awaiting} withdrawals awaiting mapping`}>
          <Icon name="expenses" size={16} /><span>{awaiting}</span>
        </Link>}
        <Link href="/settings" className={`circle ${on(['/settings']) ? 'on' : ''}`} title="Settings" aria-label="Settings"><Icon name="settings" size={16} /></Link>
        <button type="button" className="circle" title="Sign out" aria-label="Sign out" onClick={signOut}><Icon name="logout" size={16} /></button>
      </div>
    </header>
  );
}
