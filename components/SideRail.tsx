'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import WsIcon from './WsIcon';
import { WORKSPACES, wsForPath } from '@/lib/workspaces';

/** Slim left rail: logo, the four workspaces, Settings and Sign out. Opens to show names while the mouse is over it. */
export default function SideRail() {
  const path = usePathname();
  const ws = wsForPath(path);
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }
  return (
    <div className="rl-w">
      <aside className="rl" aria-label="Workspaces">
        <Link href="/workspaces" className="rl-h" aria-label="All workspaces">
          <span className="rl-lg">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-white.png" alt="" /></span>
          <span className="rl-lb rl-nm">Chapterone<br />Academy</span>
        </Link>
        <div className="rl-s">
          {WORKSPACES.map((w) => (
            <Link key={w.key} href={w.home} title={w.name} className={w.key === ws.key ? 'rl-cur' : ''} aria-current={w.key === ws.key ? 'true' : undefined}>
              <span className={`rl-ic ${w.key === ws.key ? 'on' : ''}`}><WsIcon paths={w.icon} size={22} /></span><span className="rl-lb">{w.name}</span>
            </Link>
          ))}
        </div>
        <div className="rl-f">
          <Link href="/settings" title="Settings" className={path.startsWith('/settings') ? 'rl-cur' : ''}><span className={`rl-ic ${path.startsWith('/settings') ? 'on' : ''}`}><Icon name="settings" size={20} /></span><span className="rl-lb">Settings</span></Link>
          <button type="button" title="Sign out" onClick={signOut}><span className="rl-ic"><Icon name="logout" size={20} /></span><span className="rl-lb">Sign out</span></button>
        </div>
      </aside>
    </div>
  );
}
