'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import PlusButton from './PlusButton';
import { useState } from 'react';
import { WORKSPACES, wsForPath } from '@/lib/workspaces';
import WsIcon from './WsIcon';

/** Header: greeting, pill navigation and round action buttons. */
export default function TopNav({ user, awaiting }: { user: { name: string; email: string; role: string }; awaiting: number }) {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const q = month ? `?month=${month}` : '';
  const on = (m: string[]) => m.some((p) => path === p || path.startsWith(p + '/'));
  const ws = wsForPath(path);
  const [open, setOpen] = useState(false);
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }
  return (
    <header className="tn">
      <div className="tn-hello">
        <Link href="/workspaces" className="tn-logo" aria-label="All workspaces">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-navy.png" alt="Chapterone Academy" />
        </Link>
        <div className="sw" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
          <button type="button" className="cur" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span className="m"><WsIcon paths={ws.icon} size={20} /></span>{ws.name}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          {open && (
            <div className="swm" role="menu">
              {WORKSPACES.map((w) => (
                <Link key={w.key} href={w.home} role="menuitem" className={`mi ${w.key === ws.key ? 'here' : ''}`} onClick={() => setOpen(false)}>
                  <span className="m"><WsIcon paths={w.icon} size={20} /></span>
                  <span><b>{w.name}</b><small>{w.short}</small></span>
                </Link>
              ))}
              <hr />
              <Link href="/workspaces" role="menuitem" className="mi" onClick={() => setOpen(false)}>
                <span className="m">⊞</span><span><b>All workspaces</b><small>Back to the chooser</small></span>
              </Link>
            </div>
          )}
        </div>
      </div>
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
        <Link href="/settings" className={`circle ${on(['/settings']) ? 'on' : ''}`} title="Settings" aria-label="Settings"><Icon name="settings" size={16} /></Link>
        <button type="button" className="circle" title="Sign out" aria-label="Sign out" onClick={signOut}><Icon name="logout" size={16} /></button>
      </div>
    </header>
  );
}
