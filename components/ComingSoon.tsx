import { WORKSPACES, type WsKey } from '@/lib/workspaces';
export default function ComingSoon({ ws }: { ws: WsKey }) {
  const w = WORKSPACES.find((x) => x.key === ws)!;
  return (
    <div className="card" style={{ maxWidth: 640, margin: '40px auto', textAlign: 'center', padding: '44px 32px' }}>
      <h1 style={{ margin: '0 0 8px' }}>{w.name}</h1>
      <p style={{ color: 'var(--muted)', margin: 0 }}>{w.blurb}</p>
      <p style={{ marginTop: 18, fontWeight: 600, color: 'var(--deep)' }}>This workspace is being set up and will open here soon.</p>
    </div>
  );
}
