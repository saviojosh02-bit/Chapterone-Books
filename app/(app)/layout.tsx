import { Suspense } from 'react';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';
import DbMissing from '@/components/DbMissing';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL && !process.env.POSTGRES_URL_NON_POOLING) return <DbMissing />;
  const [user, [{ n }]] = await Promise.all([requireUser(), sql`
    SELECT ((SELECT count(*) FROM bank_transactions WHERE amount < 0 AND category IS NULL)
          + (SELECT count(*) FROM card_transactions WHERE txn_type <> 'payment' AND category IS NULL))::int AS n`]);
  return (
    <div className="app">
      <div className="frame">
        <Suspense><Sidebar awaiting={n} /></Suspense>
        <main className="main">
          <Topbar user={user} />
          {children}
        </main>
      </div>
    </div>
  );
}
