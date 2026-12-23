import { Suspense } from 'react';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import TopNav from '@/components/TopNav';
import SideRail from '@/components/SideRail';
import DbMissing from '@/components/DbMissing';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL && !process.env.POSTGRES_URL_NON_POOLING) return <DbMissing />;
  const [user, [{ n }]] = await Promise.all([requireUser(), sql`
    SELECT (SELECT count(*) FROM fin_bank b WHERE b.wd > 0 AND NOT EXISTS (SELECT 1 FROM fin_bank_map m WHERE m.bank_id = b.id))::int AS n`]);
  return (
    <div className="app">
      <div className="frame wr">
        <Suspense><SideRail /></Suspense>
        <div className="wr-main">
          <Suspense><TopNav user={user} awaiting={n} /></Suspense>
          <main className="main">{children}</main>
        </div>
      </div>
    </div>
  );
}
