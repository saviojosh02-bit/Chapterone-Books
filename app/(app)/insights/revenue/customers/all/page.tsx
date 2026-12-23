import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import CustomersTable from '@/components/ins/CustomersTable';
import { CUSTOMER_COLS, getRates, invoiceOf, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'All customers · Insights · Chapterone Academy' };

export default async function AllCustomers({ searchParams }: { searchParams: Promise<{ status?: string; vertical?: string; country?: string; subjects?: string; joinFrom?: string; joinTo?: string; leftFrom?: string; leftTo?: string; n?: string }> }) {
  const sp = await searchParams;
  const u = await requireUser();
  let rows: Customer[] = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers ORDER BY cas_id`;
  const rates = await getRates();
  // Opened from Joining and churn: only the students who joined (start date, invoice above zero) or left (inactive date) in that period.
  const d = (x?: string) => (x && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '');
  const jf = d(sp.joinFrom), jt = d(sp.joinTo), lf = d(sp.leftFrom), lt = d(sp.leftTo);
  const kind = jf && jt ? 'joined' : lf && lt ? 'left' : '';
  if (kind === 'joined') rows = rows.filter((c) => !!c.start_date && String(c.start_date).slice(0, 10) >= jf && String(c.start_date).slice(0, 10) <= jt && invoiceOf(c) > 0);
  if (kind === 'left') rows = rows.filter((c) => !!c.inactive_date && String(c.inactive_date).slice(0, 10) >= lf && String(c.inactive_date).slice(0, 10) <= lt);
  return (
    <InsightsShell title="All customers" sub="Search, filter, edit or delete. Filters change the counts on the tabs.">
      <CustomersTable rows={JSON.parse(JSON.stringify(rows))} rates={rates.map} admin={u.role === 'admin'} initial={{ status: sp.status ?? (kind ? 'All' : undefined), vertical: sp.vertical, country: sp.country, subjects: sp.subjects }} />
    </InsightsShell>
  );
}
