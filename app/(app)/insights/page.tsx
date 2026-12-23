import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import CardRow from '@/components/CardRow';

export const metadata = { title: 'Insights · Chapterone Academy' };

const ART = [
  'radial-gradient(circle at 22% 78%,#FF3B1F 0,transparent 46%),radial-gradient(circle at 78% 28%,#FFB347 0,transparent 42%),radial-gradient(circle at 55% 55%,#B3122B 0,transparent 60%),#2A0A12',
  'radial-gradient(circle at 25% 75%,#2A7BE8 0,transparent 48%),radial-gradient(circle at 80% 25%,#9AD0FF 0,transparent 40%),radial-gradient(circle at 55% 55%,#1B3FB5 0,transparent 60%),#0B1A4A',
  'radial-gradient(circle at 25% 75%,#8B5CF6 0,transparent 48%),radial-gradient(circle at 78% 25%,#F0ABFC 0,transparent 40%),radial-gradient(circle at 55% 55%,#5B21B6 0,transparent 60%),#1E0B3A',
  'radial-gradient(circle at 25% 75%,#14B8A6 0,transparent 48%),radial-gradient(circle at 78% 25%,#A7F3D0 0,transparent 40%),radial-gradient(circle at 55% 55%,#0F766E 0,transparent 60%),#06302C',
  'radial-gradient(circle at 25% 75%,#F59E0B 0,transparent 48%),radial-gradient(circle at 78% 25%,#FDE68A 0,transparent 40%),radial-gradient(circle at 55% 55%,#D97706 0,transparent 60%),#3A1F04',
  'radial-gradient(circle at 25% 75%,#EC4899 0,transparent 48%),radial-gradient(circle at 78% 25%,#FBCFE8 0,transparent 40%),radial-gradient(circle at 55% 55%,#BE185D 0,transparent 60%),#3A0A24',
  'radial-gradient(circle at 25% 75%,#22C55E 0,transparent 48%),radial-gradient(circle at 78% 25%,#BBF7D0 0,transparent 40%),radial-gradient(circle at 55% 55%,#15803D 0,transparent 60%),#06280F',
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
