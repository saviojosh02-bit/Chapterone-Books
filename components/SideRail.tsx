'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import { railFor } from '@/lib/workspaces';

/** Slim left rail: the logo (back to the workspace picker), the sections of the workspace you are in, Settings and Sign out. Opens to show names while the mouse is over it. */
export default function SideRail() {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const { ws, items } = railFor(path);
  if (path === '/insights') return null;
  const open = path.startsWith('/insights/');
  const isIns = ws.key === 'insights';
  const isOn = (n: (typeof items)[number]) => n.exact ? path === n.href : n.match.some((p) => path === p || path.startsWith(p + '/'));
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }
  return (
    <div className={`rl-w${open ? ' rl-open' : ''}`}>
      <aside className="rl" aria-label={ws.name}>
        <Link href="/workspaces" className="rl-h" aria-label="Chapterone Academy: all workspaces" title="All workspaces">
          <span className="rl-lg">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-white.png" alt="" /></span>
          <span className="rl-lb rl-nm">{isIns ? 'Insights' : <>Chapterone<br />Academy</>}</span>
        </Link>
        <div className="rl-s">
          {!isIns && <div className="rl-cap rl-lb">{ws.name}</div>}
          {items.map((n) => {
            const on = isOn(n);
            return (
              <Link key={n.href} href={`${n.href}${n.keepMonth && month ? `?month=${month}` : ''}`} title={n.label} className={on ? 'rl-cur' : ''} aria-current={on ? 'page' : undefined}>
                <span className={`rl-ic ${on ? 'on' : ''}`}><Icon name={n.icon ?? 'home'} size={20} /></span><span className="rl-lb">{n.label}</span>
              </Link>
            );
          })}
        </div>
        <div className="rl-f">
          <Link href="/settings" title="Settings" className={path.startsWith('/settings') ? 'rl-cur' : ''}><span className={`rl-ic ${path.startsWith('/settings') ? 'on' : ''}`}><Icon name="settings" size={20} /></span><span className="rl-lb">Settings</span></Link>
          <button type="button" title="Sign out" onClick={signOut}><span className="rl-ic"><Icon name="logout" size={20} /></span><span className="rl-lb">Sign out</span></button>
        </div>
      </aside>
    </div>
  );
}
