'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';
import { railFor } from '@/lib/workspaces';

/** Slim left rail: the logo (back to the workspace picker), the sections of the workspace you are in, Settings and Sign out. Opens to show names while the mouse is over it. */
export default function SideRail() {
  const path = usePathname();
  const month = useSearchParams().get('month');
  const { ws, items } = railFor(path);
  const [pinned, setPinned] = useState(false);
  useEffect(() => { try { setPinned(localStorage.getItem('rail-pinned') === '1'); } catch {} }, []);
  const togglePin = () => setPinned((p) => { const n = !p; try { localStorage.setItem('rail-pinned', n ? '1' : '0'); } catch {} return n; });
  if (path === '/insights' || ws.key === 'finance') return null; // Finance uses the pills at the top instead; // after every hook, so moving between this page and the others never changes the hook count
  const open = path.startsWith('/insights/') && pinned;
  const isIns = ws.key === 'insights';
  const locked = ws.key === 'people'; // People: a fixed, always-open blue sidebar
  const isOn = (n: (typeof items)[number]) => n.exact ? path === n.href : n.match.some((p) => path === p || path.startsWith(p + '/'));
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }
  return (
    <div className={`rl-w${open ? ' rl-open' : ''}${locked ? ' rl-lock' : ''}`}>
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
          {path.startsWith('/insights/') && <button type="button" title={pinned ? 'Collapse the menu' : 'Keep the menu open'} onClick={togglePin}><span className="rl-ic"><Icon name="grid" size={20} /></span><span className="rl-lb">{pinned ? 'Collapse menu' : 'Keep menu open'}</span></button>}
          <ThemeToggle variant="rail" />
          <Link href="/settings" title="Settings" className={path.startsWith('/settings') ? 'rl-cur' : ''}><span className={`rl-ic ${path.startsWith('/settings') ? 'on' : ''}`}><Icon name="settings" size={20} /></span><span className="rl-lb">Settings</span></Link>
          <button type="button" title="Sign out" onClick={signOut}><span className="rl-ic"><Icon name="logout" size={20} /></span><span className="rl-lb">Sign out</span></button>
        </div>
      </aside>
    </div>
  );
}
