'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';

const MAIN = [
  { href: '/overview', label: 'Overview', icon: 'home', match: ['/overview'] },
  { href: '/revenue', label: 'Revenue', icon: 'revenue', match: ['/revenue'] },
  { href: '/expenses', label: 'Expenses', icon: 'expenses', match: ['/expenses'], badge: true },
  { href: '/bank', label: 'Banking', icon: 'bank', match: ['/bank', '/cards'] },
  { href: '/reports', label: 'Reports', icon: 'report', match: ['/reports'] },
];

export default function Sidebar({ awaiting }: { awaiting: number }) {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const q = month ? `?month=${month}` : '';
  const active = (m: string[]) => m.some((p) => path === p || path.startsWith(p + '/'));
  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }
  return (
    <aside className="sidebar">
      <Link href={`/overview${q}`} className="side-logo" aria-label="Chapterone Books home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-navy.png" alt="Chapterone Academy" />
      </Link>
      <nav className="nav" aria-label="Main menu">
        <div className="nav-title">Main menu</div>
        {MAIN.map((n) => (
          <Link key={n.href} href={`${n.href}${q}`} className={active(n.match) ? 'active' : ''}>
            <Icon name={n.icon} /><span>{n.label}</span>
            {n.badge && awaiting > 0 && <span className="badge" title="Withdrawals awaiting mapping">{awaiting}</span>}
          </Link>
        ))}
      </nav>
      <nav className="nav" aria-label="Others">
        <div className="nav-title">Others</div>
        <Link href="/settings" className={active(['/settings']) ? 'active' : ''}><Icon name="settings" /><span>Settings</span></Link>
        <button onClick={signOut}><Icon name="logout" /><span>Sign out</span></button>
      </nav>
    </aside>
  );
}
