/** Sign-in layout: full-screen brand background with one centred card. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg2">
      <div className="lg2-glow" aria-hidden="true" />
      <main className="lg2-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="lg2-logo" src="/logo-navy.png" alt="Chapterone Academy" />
        {children}
      </main>
      <div className="lg2-chips" aria-label="Verticals">
        <span>Connectadot Learning</span><span>Artico The School</span><span>Clef Music Learning</span><span>Pitone</span>
      </div>
      <div className="lg2-foot">Chapterone Academy · Finance workspace</div>
    </div>
  );
}
