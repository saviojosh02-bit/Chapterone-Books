'use client';
import { useRef } from 'react';

/** Horizontal row of cards with arrow buttons and a progress line, as on the Insights category page. */
export default function CardRow({ children, count }: { children: React.ReactNode; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (d: number) => ref.current?.scrollBy({ left: d * 304, behavior: 'smooth' });
  return (
    <>
      <div className="ia-row" ref={ref}>{children}</div>
      <div className="ia-ctl">
        <span className="ia-arr"><button type="button" onClick={() => go(-1)} aria-label="Previous">←</button><button type="button" onClick={() => go(1)} aria-label="Next">→</button></span>
        <span className="ia-dash">{Array.from({ length: Math.min(count, 3) }).map((_, i) => <i key={i} className={i === 0 ? 'on' : ''} />)}</span>
      </div>
    </>
  );
}
