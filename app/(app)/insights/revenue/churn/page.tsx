import { requireUser } from '@/lib/auth';
import InsightsShell, { Tiles, Empty, Soon } from '@/components/InsightsShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Joining and churn · Insights · Chapterone Academy' };

export default async function ChurnPage() {
  await requireUser();
  void Tiles; void Empty; void Soon;
  return (
    <InsightsShell active="/insights/revenue/churn" title="Joining and churn" sub="Who joined, who left, and how MRR moved each month.">
      <div className="card section"><div className="ins-bar"><select className="ins-in" disabled><option>2026</option></select><select className="ins-in" disabled><option>From: December</option></select><select className="ins-in" disabled><option>To: December</option></select><select className="ins-in" disabled><option>All verticals</option></select></div></div>
      <Tiles items={[['Joining', '—', 'New admissions that started'], ['Joining revenue', '—'], ['Churn', '—', 'Customers who left'], ['Churn revenue', '—'], ['Net students', '—'], ['Net MRR movement', '—']]} />
      <div className="card section"><h2>Month by month</h2><Empty cols={['Month', 'Joining', 'Joining MRR', 'Churn', 'Churn MRR', 'Net students', 'Net MRR', 'Total students']} note="The journey of students and MRR, month by month." /></div>
      <div className="ins-two"><div className="card section"><h2>By country</h2><Empty cols={['Country', 'Joining', 'Churn', 'Net']} note="Fills from the start and inactive dates." /></div><div className="card section"><h2>By vertical</h2><Empty cols={['Vertical', 'Joining', 'Churn', 'Net']} note="Fills from the start and inactive dates." /></div></div>
    </InsightsShell>
  );
}
