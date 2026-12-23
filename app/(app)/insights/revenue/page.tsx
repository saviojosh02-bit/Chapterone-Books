import { requireUser } from '@/lib/auth';
import InsightsShell, { Tiles, Empty, Soon } from '@/components/InsightsShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Revenue summary · Insights · Chapterone Academy' };

export default async function SummaryPage() {
  await requireUser();
  void Tiles; void Empty; void Soon;
  return (
    <InsightsShell active="/insights/revenue/revenue" title="Revenue summary" sub="Where revenue stands today: customers, MRR, ARR and the split by vertical and country.">
      <Tiles items={[['Active customers', '—', 'Counted from the Customers page'], ['Current MRR', '—', 'Active customers, in INR at today\'s rate'], ['ARR', '—', 'Total MRR × 12'], ['Average MRR per customer', '—'], ['Active subjects', '—'], ['New admissions this month', '—', 'Count and MRR']]} />
      <div className="card section"><h2>MRR by vertical</h2><Empty cols={['Vertical', 'Active customers', 'MRR (INR)', 'Share']} note="Connectadot, Clefverse, Artico and Pitone will list here once customers are added." /></div>
      <div className="card section"><h2>By country</h2><Empty cols={['Country', 'Active', 'MRR (INR)', 'Per customer (INR)', 'Inactive', 'Active rate']} note="Countries will list here once customers are added." /></div>
      <Soon>Nothing on this page is typed in. It fills itself from the Customers page.</Soon>
    </InsightsShell>
  );
}
