'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const KEY = 'theme';
const MOON = 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z';
function Glyph({ dark, size }: { dark: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dark ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></> : <path d={MOON} />}
    </svg>
  );
}

/** Light or dark for the whole site. The choice is kept in this browser and applied before the page paints (see the script in the root layout). */
export function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => setDark(document.documentElement.getAttribute('data-theme') === 'dark');
    read();
    window.addEventListener('themechange', read);
    return () => window.removeEventListener('themechange', read);
  }, []);
  const toggle = () => {
    const next = !dark;
    if (next) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem(KEY, next ? 'dark' : 'light'); } catch {}
    window.dispatchEvent(new Event('themechange'));
  };
  return { dark, toggle };
}

/** variant: rail = a row in the left rail, circle = round button in the top bar, fab = floating corner button (login and workspace picker). */
export default function ThemeToggle({ variant }: { variant: 'rail' | 'circle' | 'fab' }) {
  const { dark, toggle } = useTheme();
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  if (variant === 'rail') return <button type="button" title={label} aria-label={label} onClick={toggle}><span className="rl-ic"><Glyph dark={dark} size={20} /></span><span className="rl-lb">{dark ? 'Light mode' : 'Dark mode'}</span></button>;
  if (variant === 'circle') return <button type="button" className="circle" title={label} aria-label={label} onClick={toggle}><Glyph dark={dark} size={16} /></button>;
  return <button type="button" className="theme-fab" title={label} aria-label={label} onClick={toggle}><Glyph dark={dark} size={18} /></button>;
}

/** Floating toggle for the pages that have no sidebar or top bar. */
export function ThemeFab() {
  const path = usePathname();
  if (path !== '/login' && path !== '/workspaces') return null;
  return <ThemeToggle variant="fab" />;
}
