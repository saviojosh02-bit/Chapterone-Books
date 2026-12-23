import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import CardRow from '@/components/CardRow';
import Icon from '@/components/Icon';

export const metadata = { title: 'Insights · Chapterone Academy' };

const SOON = [
  { name: 'Cash Analytics', text: 'How cash is coming in against what was invoiced, and where the balance stands.', icon: 'bank' },
  { name: 'Expense Analytics', text: 'Where the money goes: spend by unit, vendor and month, side by side.', icon: 'expenses' },
  { name: 'Retention Analytics', text: 'How long students stay, and the months where they are most likely to leave.', icon: 'trend' },
  { name: 'Forecast and Budget', text: 'Next quarter\'s revenue and cost, set against the budget.', icon: 'report' },
  { name: 'Project Profitability', text: 'Cost, income and margin for every project.', icon: 'card' },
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
      <CardRow count={6}>
        <Link href="/insights/revenue" className="ia-c on">
          <div className="ia-vis"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19V9m6 10V5m6 14v-7m6 7H2" /></svg><b>Customer and Revenue Analytics</b></div>
          <hr />
          <p>Every student, every invoice and every month: customers, invoicing, revenue summary, joining and churn, and the monthly register.</p>
          <span className="ia-go">Open <i>→</i></span>
        </Link>
        {SOON.map((a) => (
          <div key={a.name} className="ia-c off" aria-disabled="true">
            <h2>{a.name}</h2>
            <hr />
            <p>{a.text}</p>
            <span className="ia-go"><span className="ia-ci"><Icon name={a.icon} size={18} /></span><em>Coming soon</em></span>
          </div>
        ))}
      </CardRow>
    </div>
  );
}
