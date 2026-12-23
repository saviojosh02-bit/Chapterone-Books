import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import { MovePicker } from '@/components/ins/Actions';
import { CUSTOMER_COLS, getRates, invoiceOf, inrOf, type Customer } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Move new admissions · Insights · Chapterone Academy' };

export default async function Move() {
  const u = await requireUser();
  const rows = await sql<Customer[]>`SELECT ${CUSTOMER_COLS} FROM ins_customers WHERE status = 'New Admission' ORDER BY start_date, cas_id`;
  const rates = await getRates();
  const [{ n: active }] = await sql<{ n: number }[]>`SELECT count(*)::int n FROM ins_customers WHERE status = 'Active'`;
  const list = rows.map((c) => ({ id: c.id, cas_id: c.cas_id, name: c.name, start_date: c.start_date, inr: inrOf(invoiceOf(c), c.currency, rates.map) }));
  return (
    <InsightsShell title="Move new admissions to Active" sub="Done by hand at month end. Untick anyone who should stay as a new admission. The next month then starts with a fresh list.">
      <div className="ix-tiles3"><div className="card section"><span>Moving to Active</span><b>{list.length}</b><small>New admissions this month</small></div>
        <div className="card section"><span>Their MRR</span><b>₹{list.reduce((a, x) => a + x.inr, 0).toLocaleString('en-IN')}</b><small>Joins the active base</small></div>
        <div className="card section"><span>Active after the move</span><b>{active + list.length}</b><small>{active} now + {list.length}</small></div></div>
      {u.role === 'admin' ? <MovePicker rows={list} /> : <div className="card section muted">Only admins can do this.</div>}
    </InsightsShell>
  );
}
