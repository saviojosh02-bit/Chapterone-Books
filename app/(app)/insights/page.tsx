import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import CardRow from '@/components/CardRow';

export const metadata = { title: 'Insights · Chapterone Academy' };

const ART = [
  'radial-gradient(circle at 24% 80%,#2A5BD6 0,transparent 50%),radial-gradient(circle at 80% 24%,#9AD0FF 0,transparent 44%),radial-gradient(circle at 55% 55%,#1B3FB5 0,transparent 62%),#0F2E8A',
  'radial-gradient(circle at 24% 80%,#3B82F6 0,transparent 50%),radial-gradient(circle at 80% 24%,#BFE3FF 0,transparent 44%),radial-gradient(circle at 55% 55%,#2563EB 0,transparent 62%),#1746B8',
  'radial-gradient(circle at 24% 80%,#4F6BFF 0,transparent 50%),radial-gradient(circle at 80% 24%,#C7D2FE 0,transparent 44%),radial-gradient(circle at 55% 55%,#3347D6 0,transparent 62%),#1E2C94',
  'radial-gradient(circle at 24% 80%,#0EA5E9 0,transparent 50%),radial-gradient(circle at 80% 24%,#B9ECFF 0,transparent 44%),radial-gradient(circle at 55% 55%,#1E78D6 0,transparent 62%),#0E3F8F',
  'radial-gradient(circle at 24% 80%,#2F6BFF 0,transparent 50%),radial-gradient(circle at 80% 24%,#A5C8FF 0,transparent 44%),radial-gradient(circle at 55% 55%,#1F4FD8 0,transparent 62%),#10388F',
  'radial-gradient(circle at 24% 80%,#5B7CFA 0,transparent 50%),radial-gradient(circle at 80% 24%,#DDE6FF 0,transparent 44%),radial-gradient(circle at 55% 55%,#3A57D8 0,transparent 62%),#22349A',
  'radial-gradient(circle at 24% 80%,#1D9BF0 0,transparent 50%),radial-gradient(circle at 80% 24%,#A8DEFF 0,transparent 44%),radial-gradient(circle at 55% 55%,#1768C9 0,transparent 62%),#0C3C86',
];
const MODULES: { name: string; text: string; tag: string; art: string; href?: string }[] = [
  { name: 'Customer and Revenue Analytics', text: 'Every student, every invoice and every month: customers, invoicing, revenue summary, joining and churn, and the monthly register.', tag: 'Customers · Revenue', art: ART[0], href: '/insights/revenue' },
  { name: 'Pricing', text: 'Fees for every vertical in every country, a monthly against bulk quote with a message for parents, and pricing PDFs and videos.', tag: 'Fees · Quotes', art: ART[1] },
  { name: 'Competitor and Risk Workbook', text: 'Chapter One\'s competitive position and risk, in one dashboard.', tag: 'Position · Risk', art: ART[2] },
  { name: 'Churn and Unit Economics Review', text: 'Why students leave, and what each student earns and costs.', tag: 'Churn · Unit economics', art: ART[3] },
  { name: 'Marketing and Pricing Review', text: 'How marketing and pricing choices are working.', tag: 'Marketing · Pricing', art: ART[4] },
  { name: 'Financial Model', text: 'The scenario dashboard for Chapter One\'s financial model.', tag: 'Scenarios', art: ART[5] },
  { name: 'Vertical Performance Dashboard', text: 'How each vertical is performing.', tag: 'Verticals', art: ART[6] },
];

export default async function InsightsHome() {
  await requireUser();
  return (
    <div className="ia-land">
      <header className="ia-top">
        <Link href="/workspaces" className="ia-brand" title="Back to all workspaces" aria-label="Insights: back to all workspaces">
          <span className="ia-lg">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-white.png" alt="" /></span>
          <b>Insights</b>
        </Link>
      </header>
      <div className="ia-globe" aria-hidden="true" />
      <h1>Choose a category <span>↴</span></h1>
      <CardRow count={MODULES.length}>
        {MODULES.map((m, i) => {
          const n = String(i + 1).padStart(2, '0');
          const inner = (
            <>
              <div className="fc-art" style={{ background: m.art }}><span>{m.tag}</span></div>
              <div className="fc-body">
                <i className="fc-tab" />
                <h2>{m.name}</h2>
                <p>{m.text}</p>
                <div className="fc-foot"><span><b>{n}</b><small>Module</small></span><em>{m.href ? <>Open <i>→</i></> : 'Coming soon'}</em></div>
              </div>
            </>
          );
          return m.href
            ? <Link key={m.name} href={m.href} className="fc on">{inner}</Link>
            : <div key={m.name} className="fc off" aria-disabled="true">{inner}</div>;
        })}
      </CardRow>
    </div>
  );
}
