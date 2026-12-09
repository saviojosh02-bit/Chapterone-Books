import FinWorkspace from '@/components/fin/FinWorkspace';

export const metadata = { title: 'Banking · Chapterone Academy Finance' };

export default async function BankPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <FinWorkspace view="banking" acct={sp.acct === 'card' ? 'card' : 'bank'} openImport={sp.import === '1'} />;
}
