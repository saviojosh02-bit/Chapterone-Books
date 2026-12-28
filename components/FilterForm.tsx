'use client';
import type { ReactNode } from 'react';

/** A filter bar that applies as soon as a choice changes (no Show button needed).
 *  Month and quarter overrule each other, so picking one clears the other. */
export default function FilterForm({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <form
      method="get"
      className={className}
      style={{ margin: 0 }}
      onChange={(e) => {
        const f = e.currentTarget as HTMLFormElement, t = e.target as unknown as HTMLSelectElement;
        const pair = t.name === 'm' ? 'q' : t.name === 'q' ? 'm' : t.name === 'tm' ? 'tq' : t.name === 'tq' ? 'tm' : '';
        if (pair && t.value) { const o = f.elements.namedItem(pair) as unknown as HTMLSelectElement | null; if (o) o.value = ''; }
        f.requestSubmit();
      }}
    >
      {children}
      <noscript><button className="btn ghost sm" type="submit">Show</button></noscript>
    </form>
  );
}
