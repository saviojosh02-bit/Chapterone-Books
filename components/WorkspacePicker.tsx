'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { WORKSPACES as ALL, type WsKey } from '@/lib/workspaces';
import WsIcon from './WsIcon';

function greeting(h: number) { return h < 12 ? 'Good morning,' : h < 17 ? 'Good afternoon,' : 'Good evening,'; }
const WP = 'M0 110 C200 40 600 40 800 110 S1400 180 1600 110 S2200 40 2400 110 S3000 180 3200 110 L3200 200 L0 200Z';

/** "Choose a workspace" page: grid frame, greeting and four tall cards; the navy highlight follows hover or focus. */
export default function WorkspacePicker({ first, isAdmin, allowed, denied }: { first: string; isAdmin: boolean; allowed: WsKey[]; denied?: boolean }) {
  const WORKSPACES = ALL.filter((w) => allowed.includes(w.key));
  const router = useRouter();
  const [on, setOn] = useState(0);
  const [hi, setHi] = useState('Welcome,');
  useEffect(() => { setHi(greeting(new Date().getHours())); }, []);
  const n = WORKSPACES.length;
  async function signOut() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }
  return (
    <div className="ax">
      <div className="ax-frame">
        <header className="ax-hd"><span className="ax-lg ax-lg-blue">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-white.png" alt="Chapterone Academy" /></span>
          <div className="ax-acts">
            {isAdmin && <a className="ax-help" href="/settings#users">Who can sign in <i>↗</i></a>}
            <button type="button" className="ax-help" onClick={signOut}>Sign out <i>↪</i></button>
          </div>
        </header>
        <main className="wg-wrap">
          <h1 className="wg-t">{hi} <em>{first}</em><span className="ax-ar">↴</span></h1>
          {denied && <div className="notice err" style={{ maxWidth: 560 }}>You don’t have access to that workspace.</div>}
          {WORKSPACES.length === 0 && <div className="notice" style={{ maxWidth: 560 }}>You’re signed in, but no workspace has been opened for you yet. Ask an admin to give you access.</div>}
          <div className="wg-cards" role="list">
            {WORKSPACES.map((w, i) => (
              <div key={w.key} role="listitem" tabIndex={0} className={`wg-c ${on === i ? 'on' : ''}`}
                onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => router.push(w.home)}
                onKeyDown={(e) => { if (e.key === 'Enter') router.push(w.home); }}>
                <div className="wg-ic"><WsIcon paths={w.icon} /></div>
                <h3>{w.name}</h3>
                <div className="wg-lb">{w.short}</div>
                <p className="wg-ds">{w.blurb}</p>
                <div className="wg-go"><span>Open</span><i>→</i></div>
                <svg className="wg-wave" viewBox="0 0 3200 200" preserveAspectRatio="none" aria-hidden="true"><path d={WP} fill="rgba(255,255,255,.14)" /></svg>
              </div>
            ))}
          </div>
          <div className="wg-foot">
            <div className="wg-prog">{WORKSPACES.map((w, i) => <i key={w.key} className={on === i ? 'on' : ''} />)}</div>
            <div className="wg-nav">
              <button type="button" aria-label="Previous workspace" onClick={() => setOn((on + n - 1) % n)}>←</button>
              <button type="button" aria-label="Next workspace" onClick={() => setOn((on + 1) % n)}>→</button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
