import FinWorkspace from '@/components/fin/FinWorkspace';

export const metadata = { title: 'Payroll · Chapterone Academy Finance' };

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ import?: string }> }) {
  const sp = await searchParams;
  return <FinWorkspace view="payroll" openImport={sp.import === '1'} />;
}
