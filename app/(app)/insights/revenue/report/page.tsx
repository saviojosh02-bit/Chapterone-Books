import { requireUser } from '@/lib/auth';
import InsightsShell, { Tiles, Empty, Soon } from '@/components/InsightsShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Internal report · Insights · Chapterone Academy' };

export default async function ReportPage() {
  await requireUser();
  void Tiles; void Empty; void Soon;
  return (
    <InsightsShell active="/insights/revenue/report" title="Internal report" sub="One month at a glance: students, MRR, invoices sent and not sent, with the reasons.">
      <div className="card section"><div className="ins-bar"><select className="ins-in" disabled><option>Reporting month: November 2026</option></select></div></div>
      <Tiles items={[['Existing active students', '—'], ['New admissions', '—'], ['Total students', '—'], ['Existing active MRR', '—'], ['New admission MRR', '—'], ['Total invoice base', '—']]} />
      <div className="ins-two"><div className="card section"><h2>Existing students invoicing</h2><Empty cols={['', 'Count', 'Value (INR)']} note="Invoices sent and not sent." /></div><div className="card section"><h2>New admission invoicing</h2><Empty cols={['', 'Count', 'Value (INR)']} note="Invoices sent and not sent." /></div></div>
      <div className="card section"><h2>Notes and reasons</h2><Empty cols={['Customer', 'Reason']} note="Why invoices were not sent." /></div>
    </InsightsShell>
  );
}
