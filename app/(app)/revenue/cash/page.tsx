import { requireUser } from '@/lib/auth';
import { cashFlow } from '@/lib/cashflow';
import { currentMonth } from '@/lib/months';
import CashFlowView from './CashFlowView';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cash flow · Chapterone Academy Finance' };

export default async function CashFlowPage() {
  await requireUser();
  const { months } = await cashFlow();
  return <CashFlowView months={months} cur={currentMonth()} />;
}
