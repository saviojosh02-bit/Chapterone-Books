export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-frame">
        <div className="auth-side brand-only">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-navy.png" alt="Chapterone Academy" />
        </div>
        <div className="auth-card">{children}</div>
      </div>
    </div>
  );
}
