import { requireUser } from '@/lib/auth';
import InsightsShell from '@/components/InsightsShell';
import CustomerForm from '@/components/ins/CustomerForm';
import AddTabs from '@/components/ins/AddTabs';
import { getRates } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Add customer · Insights · Chapterone Academy' };

export default async function NewCustomer() {
  const u = await requireUser();
  const rates = await getRates();
  return (
    <InsightsShell title="Add a customer" actions={<AddTabs on="one" />} sub="Type the student details. Currency, invoice amount and INR are calculated for you.">
      {u.role === 'admin' ? <CustomerForm rates={rates.map} /> : <div className="card section muted">Only admins can add customers.</div>}
    </InsightsShell>
  );
}
