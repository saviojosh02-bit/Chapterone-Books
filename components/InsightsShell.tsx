/** Title block of every Customer and Revenue Analytics page. The page menu lives in the layout's side panel. */
export default function InsightsShell({ title, sub, children }: { active?: string; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="ins">
      <h1 className="ins-h">{title}</h1>
      <p className="ins-sub">{sub}</p>
      {children}
    </div>
  );
}

export function Tiles({ items }: { items: [string, string, string?][] }) {
  return <div className="ins-tiles">{items.map(([l, v, f]) => <div key={l} className="ins-tile"><span>{l}</span><b>{v}</b>{f && <small>{f}</small>}</div>)}</div>;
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
