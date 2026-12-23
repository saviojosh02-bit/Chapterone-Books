import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import CustomerForm from '@/components/ins/CustomerForm';
import { CUSTOMER_COLS, getRates, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit customer · Insights · Chapterone Academy' };

export default async function EditCustomer({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const n = Number(id); if (!Number.isInteger(n)) notFound();
  const [c] = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers WHERE id = ${n}`;
  if (!c) notFound();
  const rates = await getRates();
  return (
    <InsightsShell title={`Edit ${c.name}`} sub={c.cas_id}>
      {u.role === 'admin' ? <CustomerForm initial={JSON.parse(JSON.stringify(c))} editId={c.id} rates={rates.map} /> : <div className="card section muted">Only admins can edit customers.</div>}
    </InsightsShell>
  );
}
