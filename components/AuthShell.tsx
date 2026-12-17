/** Sign-in layout: grid frame, navy panel with moving waves on the left, the form on the right. */
const WP = 'M0 110 C200 40 600 40 800 110 S1400 180 1600 110 S2200 40 2400 110 S3000 180 3200 110 L3200 200 L0 200Z';

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ax">
      <div className="ax-frame">
        <header className="ax-hd">
          <span className="ax-lg">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-navy.png" alt="Chapterone Academy" /></span>
          <a className="ax-help" href="mailto:chapteroneacademy@gmail.com">Need help <i>↗</i></a>
        </header>
        <div className="ax-body">
          <section className="ax-panel" aria-hidden="false">
            <div className="ax-lines" aria-hidden="true"><i /></div>
            <h1 className="ax-t">Welcome<br /><em>Chapterone Academy</em><span className="ax-ar">↴</span></h1>
            <p className="ax-st">Every rupee,<br />every payslip,<br />every project, mapped.</p>
            <div className="ax-wv" aria-hidden="true">
              {[['w1', 0.16], ['w2', 0.2], ['w3', 0.12]].map(([c, o]) => (
                <svg key={c as string} className={c as string} viewBox="0 0 3200 200" preserveAspectRatio="none"><path d={WP} fill={`rgba(255,255,255,${o})`} /></svg>
              ))}
            </div>
          </section>
          <main className="ax-form">{children}</main>
        </div>
      </div>
    </div>
  );
}
