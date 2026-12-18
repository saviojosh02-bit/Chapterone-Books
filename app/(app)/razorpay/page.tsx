import { requireUser } from '@/lib/auth';
import { rzMonthly, rzStatuses } from '@/lib/razorpay';
import { currentMonth } from '@/lib/months';
import RazorpayDashboard from './RazorpayDashboard';

export const metadata = { title: 'Razorpay · Chapterone Academy Finance' };
export const dynamic = 'force-dynamic';

export default async function RazorpayPage() {
  const user = await requireUser();
  const [rows, statuses] = await Promise.all([rzMonthly(), rzStatuses()]);
  return <RazorpayDashboard rows={rows} statuses={statuses} isAdmin={user.role === 'admin'} cur={currentMonth()} />;
}
