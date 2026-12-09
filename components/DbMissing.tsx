import AuthShell from './AuthShell';
export default function DbMissing() {
  return (
    <AuthShell>
      <div className="eyebrow">Almost there</div>
      <h1 style={{ margin: '4px 0 10px' }}>Connect a database</h1>
      <p className="muted">Chapterone Books is deployed but has no database yet. In Vercel, open this project and choose <strong>Storage → Create Database → Neon (Postgres)</strong>, connect it to the project, then redeploy.</p>
      <p className="muted">After that, open <code>/setup</code> to create the first admin.</p>
    </AuthShell>
  );
}
