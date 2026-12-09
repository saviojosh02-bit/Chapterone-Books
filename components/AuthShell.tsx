export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo-navy.png" alt="Chapterone Academy" />
        {children}
      </div>
      <div className="auth-foot">Chapterone Books · private, invite-only finance workspace</div>
    </div>
  );
}
