'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { WORKSPACES } from '@/lib/workspaces';
import WsIcon from './WsIcon';

function greeting(h: number) { return h < 12 ? 'Good morning,' : h < 17 ? 'Good afternoon,' : 'Good evening,'; }

/** "Choose a workspace" page: greeting plus four cards that open on hover, focus or tap. */
export default function WorkspacePicker({ first }: { first: string }) {
  const router = useRouter();
  const [on, setOn] = useState(0);
  const [hi, setHi] = useState('Welcome,');
  useEffect(() => { setHi(greeting(new Date().getHours())); }, []);
  return (
    <div className="ol">
      <div className="ol-glow" aria-hidden="true" />
      <main className="ol-wide">
        <h1 className="ol-h">{hi} <em>{first}</em></h1>
        <div className="wcards" role="list">
          {WORKSPACES.map((w, i) => (
            <div key={w.key} role="listitem" tabIndex={0} className={`wc ${on === i ? 'on' : ''}`}
              onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)}
              onKeyDown={(e) => { if (e.key === 'Enter') router.push(w.home); }}>
              <div className="no">0{i + 1}</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div className="art"><img src={`/ws/${w.key}.jpg`} alt="" /></div>
              <div className="wic"><WsIcon paths={w.icon} /></div>
              <h3>{w.name}</h3>
              <p className="ds">{w.blurb}</p>
              <button type="button" className="go" onClick={(e) => { e.stopPropagation(); router.push(w.home); }}>Open {w.name} →</button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
