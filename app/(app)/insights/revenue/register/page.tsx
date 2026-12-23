import { requireUser } from '@/lib/auth';
import InsightsShell, { Tiles, Empty, Soon } from '@/components/InsightsShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Monthly register · Insights · Chapterone Academy' };

export default async function RegisterPage() {
  await requireUser();
  void Tiles; void Empty; void Soon;
  return (
    <InsightsShell active="/insights/revenue/register" title="Monthly register" sub="The permanent record of every closed month, including students we do not invoice.">
      <div className="card section"><h2>Closed months</h2><Empty cols={['Month', 'Students', 'Invoices sent', 'Not sent', 'Sent (INR)', 'Pending (INR)']} note="No month closed yet. When you close a month in the Invoicing tracker it is saved here, frozen, with the amount, status, sent tick and note of every student." /></div>
      <Soon>This register belongs to Revenue and Customers only. Payroll and the other modules keep their own.</Soon>
    </InsightsShell>
  );
}
