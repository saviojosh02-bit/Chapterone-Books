import { sql } from '@/lib/db';
import { addMonths, currentMonth, monthLabel } from '@/lib/months';
import { acctName } from '@/app/(app)/revenue/labels';

/** Revenue upload reminders, same pattern as Razorpay: one note per month still missing a Zoho file
 *  (accrual or cash, per account) from Apr 2026. Red once the 5th of the next month has passed, blue while inside the window. */
export async function RevFlags({ isAdmin }: { isAdmin: boolean }) {
  const cur = currentMonth();
  const first = '2026-04';
  const last = addMonths(cur, -1);
  const todayIst = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const [ents, imps] = await Promise.all([
    sql<{ id: number; name: string; short_name: string }[]>`SELECT id, name, short_name FROM entities ORDER BY sort, name`,
    sql<{ m: string; e: number; basis: string }[]>`SELECT to_char(month, 'YYYY-MM') AS m, entity_id AS e, basis FROM revenue_imports WHERE deleted_at IS NULL AND month >= '2026-04-01'`,
  ]);
  const have = new Set(imps.map((i) => `${i.m}|${i.e}|${i.basis}`));
  const notes: { m: string; late: boolean; miss: string[] }[] = [];
  for (let m = first; m <= last; m = addMonths(m, 1)) {
    const miss: string[] = [];
    for (const e of ents) for (const b of ['accrual', 'cash']) if (!have.has(`${m}|${e.id}|${b}`)) miss.push(`${acctName(e)}: Zoho ${b} file`);
    if (miss.length) notes.push({ m, late: `${addMonths(m, 1)}-05` < todayIst, miss });
  }
  if (!notes.length) {
    return <div className="rzfl"><div className="fl blue"><i>i</i><div><b>All months are updated</b><span>{monthLabel(cur)} will need its Zoho invoice files once the month closes.</span></div></div></div>;
  }
  return (
    <div className="rzfl">
      {notes.map((n) => (
        <div key={n.m} className={`fl ${n.late ? 'red' : 'blue'}`}><i>!</i><div>{n.late && <em className="imp">IMPORTANT · OVERDUE</em>}<b>{monthLabel(n.m)} · Revenue not uploaded</b>
          <span>Missing: {n.miss.join('; ')}. {isAdmin ? 'Use Import Invoice to upload them' : 'An admin needs to upload them'}; the month fills in automatically.</span></div></div>
      ))}
    </div>
  );
}
