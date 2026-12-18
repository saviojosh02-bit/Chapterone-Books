import FinWorkspace from '@/components/fin/FinWorkspace';
import { RzFlags } from '@/components/RzMatch';
import { rzStatuses } from '@/lib/razorpay';

export const metadata = { title: 'Banking · Chapterone Academy Finance' };

export default async function BankPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const st = await rzStatuses().catch(() => []);
  return (
    <>
      <RzFlags st={st} where="bank" />
      <FinWorkspace view="banking" acct={sp.acct === 'card' ? 'card' : 'bank'} openImport={sp.import === '1'} />
    </>
  );
}
