import { Stat } from '@/components/ins/ui';
import ExportPage from '@/components/ins/ExportPage';

/** Title block of every Customer and Revenue Analytics page. The page menu lives in the side panel. */
export default function InsightsShell({ title, sub, actions, children }: { active?: string; title: string; sub?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="ins">
      <div className="ix-head">
        <div><h1 className="ins-h">{title}</h1>{sub && <p className="ins-sub">{sub}</p>}</div>
        <div className="ix-acts">{actions}<ExportPage title={title} /></div>
      </div>
      {children}
    </div>
  );
}

const ICON: Record<string, string> = { b: 'users', g: 'check', o: 'clock', p: 'trend', r: 'arrow' };
export function Tiles({ items, cols }: { items: [string, string, string?, string?, string?, string?][]; cols?: number }) {
  return <div className="uk-stats" style={{ gridTemplateColumns: `repeat(${cols ?? Math.min(items.length, 4)},minmax(0,1fr))` }}>{items.map(([l, v, f, c, i, h]) => <Stat key={l} icon={i ?? ICON[c ?? 'b']} color={c ?? 'b'} label={l} value={v} foot={f} href={h} />)}</div>;
}

export function Empty({ cols, note }: { cols: string[]; note: string }) {
  return (
    <div className="table-wrap"><table><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody><tr><td colSpan={cols.length} className="muted" style={{ textAlign: 'left', padding: '22px 12px' }}>{note}</td></tr></tbody></table></div>
  );
}

export function Soon({ children }: { children: React.ReactNode }) {
  return <div className="ins-soon"><span>Next step</span>{children}</div>;
}
