import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import CustomersTable from '@/components/ins/CustomersTable';
import { CUSTOMER_COLS, getRates, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'All customers · Insights · Chapterone Academy' };

export default async function AllCustomers({ searchParams }: { searchParams: Promise<{ status?: string; vertical?: string; country?: string; subjects?: string }> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const rows = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers ORDER BY cas_id`;
  const rates = await getRates();
  return (
    <InsightsShell title="All customers" sub="Search, filter, edit or delete. Filters change the counts on the tabs.">
      <CustomersTable rows={JSON.parse(JSON.stringify(rows))} rates={rates.map} admin={u.role === 'admin'} initial={{ status: sp.status, vertical: sp.vertical, country: sp.country, subjects: sp.subjects }} />
    </InsightsShell>
  );
}
