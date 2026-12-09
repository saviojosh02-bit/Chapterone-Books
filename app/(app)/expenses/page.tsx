import SectionTabs from '@/components/SectionTabs';
import Link from 'next/link';
import { sql } from '@/lib/db';
import MonthPicker from '@/components/MonthPicker';
import FilterBar from '@/components/FilterBar';
import Queue, { type OpenAccrual, type OpenCharge, type QRow } from './Queue';
import Accruals, { type AccrualRow } from './Accruals';
import { refData, summary } from '@/lib/metrics';
import { fyLabel, monthLabel, monthStart, nextMonthStart, periodFrom, type Period } from '@/lib/months';
import { money, fmtDate } from '@/lib/format';
import { intParam, monthParam, str, type SP } from '@/lib/params';

const allocLabel = () => sql`b.name || coalesce(' · ' || d.name, '') || ' · ' || c.name || ' · ' || to_char(a.accrual_month, 'Mon YYYY')`;

export default async function Expenses({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const month = monthParam(sp.month);
  const tab = str(sp.tab) ?? 'queue';
  const scope = str(sp.scope) ?? 'awaiting';
  const ref = await refData();
  const s = await summary(periodFrom({ month }));
  const q = (t: string, extra = '') => `/expenses?month=${month}&tab=${t}${extra}`;
  const refd = { bus: ref.bus, departments: ref.departments, categories: ref.categories, cardAccounts: ref.cardAccounts, entities: ref.entities };

  return (
    <>
      <SectionTabs tabs={[{ href: '/revenue', label: 'Revenue' }, { href: '/expenses', label: 'Expenses' }]} />
      <div className="page-head">
        <div><div className="eyebrow">Expenses</div><h1>{monthLabel(month)}</h1><p>Map bank withdrawals and card charges, record accruals, and link card bills and payments.</p></div>
        <MonthPicker month={month} />
      </div>
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Link className="stat accent" href={q('ledger')}><div className="label">Accrued operating expenses</div><div className="value">{money(s.accrued, { whole: true })}</div><div className="sub">by accrual month</div></Link>
        <Link className="stat accent" href={q('ledger', '&basis=cash')}><div className="label">Operating cash paid</div><div className="value">{money(s.cashPaid, { whole: true })}</div><div className="sub">by payment date</div></Link>
        <Link className={`stat ${s.awaitingCount ? 'alert' : ''}`} href={q('queue')}><div className="label">Awaiting mapping</div><div className="value">{s.awaitingCount}</div><div className="sub">{money(s.unmappedAmount, { whole: true })} unmapped</div></Link>
        <Link className="stat" href={q('settlements')}><div className="label">Card bills to link</div><div className="value">{s.settlementsOpen}</div><div className="sub">settlements with unlinked balance</div></Link>
      </div>
      <nav className="tabs">
        <Link className={tab === 'queue' ? 'active' : ''} href={q('queue')}>Mapping queue{s.awaitingCount ? <span className="badge">{s.awaitingCount}</span> : null}</Link>
        <Link className={tab === 'settlements' ? 'active' : ''} href={q('settlements')}>Card settlements</Link>
        <Link className={tab === 'accruals' ? 'active' : ''} href={q('accruals')}>Accrued expenses</Link>
        <Link className={tab === 'ledger' ? 'active' : ''} href={q('ledger')}>Expense ledger</Link>
      </nav>
      {tab === 'queue' && <QueueTab month={month} scope={scope} focus={str(sp.focus)} refd={refd} />}
      {tab === 'settlements' && <SettlementsTab month={month} refd={refd} />}
      {tab === 'accruals' && <AccrualsTab month={month} refd={refd} all={str(sp.all) === '1'} />}
      {tab === 'ledger' && <LedgerTab sp={sp} month={month} />}
    </>
  );
}

async function loadQueueSupport() {
  const accruals = await sql<OpenAccrual[]>`
    SELECT ae.id, ae.vendor, ae.description, to_char(ae.accrual_month,'YYYY-MM') AS accrual_month, ae.amount, e.short_name AS entity,
           (ae.amount - coalesce((SELECT sum(amount) FROM accrual_payments WHERE accrued_expense_id = ae.id),0))::numeric AS outstanding
    FROM accrued_expenses ae JOIN entities e ON e.id = ae.entity_id WHERE ae.paid_via = 'bank' ORDER BY ae.accrual_month, ae.vendor`;
  const charges = await sql<OpenCharge[]>`
    SELECT ct.id, ct.card_account_id, ca.name AS account, ct.txn_date, ct.description, ct.txn_type, ct.amount, ct.category,
           (ct.amount - coalesce((SELECT sum(abs(amount)) FROM card_settlements WHERE card_txn_id = ct.id),0))::numeric AS outstanding
    FROM card_transactions ct JOIN card_accounts ca ON ca.id = ct.card_account_id
    WHERE ct.txn_type <> 'payment' AND ct.txn_date > (now() - interval '18 months')
    ORDER BY ct.txn_date, ct.id LIMIT 3000`;
  return { accruals, charges };
}

const queueRowsSql = (where: ReturnType<typeof sql>, cardWhere: ReturnType<typeof sql>) => sql<QRow[]>`
  SELECT * FROM (
    SELECT 'bank-' || bt.id AS key, 'bank' AS kind, bt.id, bt.txn_date, bt.orig_date, bt.description, bt.reference, bt.orig_amount,
           -bt.amount AS amount, -bt.amount AS signed_amount, bt.raw, bt.source_row, si.filename, ba.name AS account, NULL AS txn_type, bt.category,
           (SELECT json_agg(json_build_object('bu_id', a.bu_id, 'department_id', a.department_id, 'category_id', a.category_id, 'accrual_month', a.accrual_month, 'amount', a.amount, 'memo', a.memo, 'label', ${allocLabel()}) ORDER BY a.id)
              FROM allocations a JOIN business_units b ON b.id=a.bu_id JOIN expense_categories c ON c.id=a.category_id LEFT JOIN departments d ON d.id=a.department_id WHERE a.bank_txn_id = bt.id) AS allocs,
           ws.unmapped AS unlinked,
           coalesce((SELECT json_agg(json_build_object('id', card_txn_id, 'amount', amount)) FROM card_settlements WHERE bank_txn_id = bt.id),
                    (SELECT json_agg(json_build_object('id', accrued_expense_id, 'amount', amount)) FROM accrual_payments WHERE bank_txn_id = bt.id)) AS links
    FROM bank_transactions bt JOIN bank_accounts ba ON ba.id = bt.bank_account_id LEFT JOIN statement_imports si ON si.id = bt.import_id
    LEFT JOIN v_withdrawal_split ws ON ws.bank_txn_id = bt.id
    WHERE bt.amount < 0 ${where}
    UNION ALL
    SELECT 'card-' || ct.id, 'card', ct.id, ct.txn_date, ct.orig_date, ct.description, ct.reference, ct.orig_amount,
           ct.amount, CASE WHEN ct.txn_type = 'refund' THEN -ct.amount ELSE ct.amount END, ct.raw, ct.source_row, si.filename, ca.name, ct.txn_type, ct.category,
           (SELECT json_agg(json_build_object('bu_id', a.bu_id, 'department_id', a.department_id, 'category_id', a.category_id, 'accrual_month', a.accrual_month, 'amount', a.amount, 'memo', a.memo, 'label', ${allocLabel()}) ORDER BY a.id)
              FROM allocations a JOIN business_units b ON b.id=a.bu_id JOIN expense_categories c ON c.id=a.category_id LEFT JOIN departments d ON d.id=a.department_id WHERE a.card_txn_id = ct.id),
           NULL, NULL
    FROM card_transactions ct JOIN card_accounts ca ON ca.id = ct.card_account_id LEFT JOIN statement_imports si ON si.id = ct.import_id
    WHERE ct.txn_type <> 'payment' ${cardWhere}
  ) x ORDER BY txn_date, kind, id LIMIT 2000`;

async function QueueTab({ month, scope, focus, refd }: { month: string; scope: string; focus?: string; refd: Parameters<typeof Queue>[0]['refd'] & { entities: unknown } }) {
  const from = monthStart(month), to = nextMonthStart(month);
  const awaiting = scope === 'awaiting' || scope === 'all-months';
  const allMonths = scope === 'all-months';
  const rows = await queueRowsSql(
    sql`${allMonths ? sql`` : sql`AND bt.txn_date >= ${from} AND bt.txn_date < ${to}`} ${awaiting ? sql`AND (bt.category IS NULL OR (bt.category = 'card_settlement' AND ws.unmapped > 0.004))` : sql``}`,
    sql`${allMonths ? sql`` : sql`AND ct.txn_date >= ${from} AND ct.txn_date < ${to}`} ${awaiting ? sql`AND ct.category IS NULL` : sql``}`,
  );
  const { accruals, charges } = await loadQueueSupport();
  const link = (s: string) => `/expenses?month=${month}&tab=queue&scope=${s}`;
  return (
    <div className="card">
      <div className="card-head">
        <div className="toolbar">
          <Link className={`btn sm ${scope === 'awaiting' ? '' : 'ghost'}`} href={link('awaiting')}>Awaiting · {monthLabel(month)}</Link>
          <Link className={`btn sm ${scope === 'all-months' ? '' : 'ghost'}`} href={link('all-months')}>Awaiting · all months</Link>
          <Link className={`btn sm ${scope === 'all' ? '' : 'ghost'}`} href={link('all')}>Everything · {monthLabel(month)}</Link>
        </div>
        <span className="muted small">Select rows to classify in bulk, or use Split for one transaction across several business units.</span>
      </div>
      <Queue rows={rows} refd={refd} accruals={accruals} charges={charges} month={month} focus={focus} scope={scope} />
    </div>
  );
}

async function SettlementsTab({ month, refd }: { month: string; refd: Parameters<typeof Queue>[0]['refd'] }) {
  const from = monthStart(month), to = nextMonthStart(month);
  const rows = await queueRowsSql(sql`AND bt.category = 'card_settlement' AND bt.txn_date >= ${from} AND bt.txn_date < ${to}`, sql`AND false`);
  const { accruals, charges } = await loadQueueSupport();
  const open = await sql<{ account: string; month: string; n: number; amt: number }[]>`
    SELECT ca.name AS account, to_char(date_trunc('month', ct.txn_date),'YYYY-MM') AS month, count(*)::int AS n,
      sum(CASE WHEN ct.txn_type='refund' THEN -1 ELSE 1 END * (ct.amount - coalesce((SELECT sum(abs(amount)) FROM card_settlements WHERE card_txn_id=ct.id),0)))::numeric AS amt
    FROM card_transactions ct JOIN card_accounts ca ON ca.id = ct.card_account_id
    WHERE ct.txn_type <> 'payment' AND ct.amount - coalesce((SELECT sum(abs(amount)) FROM card_settlements WHERE card_txn_id=ct.id),0) > 0.004
    GROUP BY 1, 2 ORDER BY 2, 1`;
  return (<>
    <div className="card">
      <div className="card-head"><div><h2>Card bill payments · {monthLabel(month)}</h2><div className="muted small">Bank withdrawals classified as card bill settlements, with what each one pays. To mark a new withdrawal as a card bill, use <em>Card bill</em> in the mapping queue.</div></div></div>
      <Queue rows={rows} refd={refd} accruals={accruals} charges={charges} month={month} scope="settlements" />
    </div>
    <div className="card section">
      <h2 style={{ marginBottom: 10 }}>Unsettled card charges</h2>
      <table><thead><tr><th>Card</th><th>Charge month</th><th className="num">Charges</th><th className="num">Unsettled (net)</th></tr></thead>
        <tbody>{open.length === 0 ? <tr><td colSpan={4} className="empty">Every card charge has been settled from the bank.</td></tr>
          : open.map((o) => <tr key={o.account + o.month}><td>{o.account}</td><td><Link href={`/cards?month=${o.month}`}>{monthLabel(o.month)}</Link></td><td className="num">{o.n}</td><td className="num">{money(o.amt)}</td></tr>)}</tbody></table>
    </div>
  </>);
}

async function AccrualsTab({ month, refd, all }: { month: string; refd: Parameters<typeof Accruals>[0]['refd']; all: boolean }) {
  const rows = await sql<AccrualRow[]>`
    SELECT ae.id, ae.entity_id, e.name AS entity, ae.vendor, ae.description, to_char(ae.accrual_month,'YYYY-MM') AS accrual_month, ae.amount, ae.paid_via, ae.paid_date, ae.notes,
      coalesce((SELECT sum(amount) FROM accrual_payments WHERE accrued_expense_id = ae.id),0)::numeric AS paid,
      (SELECT json_agg(json_build_object('bu_id', a.bu_id, 'department_id', a.department_id, 'category_id', a.category_id, 'accrual_month', a.accrual_month, 'amount', a.amount, 'memo', a.memo, 'label', ${allocLabel()}) ORDER BY a.id)
         FROM allocations a JOIN business_units b ON b.id=a.bu_id JOIN expense_categories c ON c.id=a.category_id LEFT JOIN departments d ON d.id=a.department_id WHERE a.accrued_expense_id = ae.id) AS lines,
      (SELECT json_agg(json_build_object('bank_txn_id', ap.bank_txn_id, 'txn_date', bt.txn_date, 'amount', ap.amount)) FROM accrual_payments ap JOIN bank_transactions bt ON bt.id = ap.bank_txn_id WHERE ap.accrued_expense_id = ae.id) AS payments
    FROM accrued_expenses ae JOIN entities e ON e.id = ae.entity_id
    ${all ? sql`` : sql`WHERE ae.accrual_month = ${monthStart(month)} OR (ae.paid_via = 'bank' AND ae.amount > coalesce((SELECT sum(amount) FROM accrual_payments WHERE accrued_expense_id = ae.id),0) + 0.004)`}
    ORDER BY ae.accrual_month DESC, ae.vendor`;
  return (
    <div className="card">
      <div className="card-head"><div><h2>Accrued expenses</h2><div className="muted small">{all ? 'All accruals.' : `Accruals for ${monthLabel(month)} plus anything still unpaid.`} <Link href={`/expenses?month=${month}&tab=accruals${all ? '' : '&all=1'}`}>{all ? 'Show this month only' : 'Show all'}</Link></div></div></div>
      <Accruals rows={rows.map((r) => ({ ...r, lines: r.lines ?? [] }))} refd={refd} month={month} />
    </div>
  );
}

async function LedgerTab({ sp, month }: { sp: Awaited<SP>; month: string }) {
  const ref = await refData();
  const basis = str(sp.basis) === 'cash' ? 'cash' : 'accrual';
  const fy = intParam(sp.fy);
  const p: Period = fy ? periodFrom({ fy, q: intParam(sp.q), month: str(sp.pm) }) : periodFrom({ month });
  const bu = intParam(sp.bu), dept = intParam(sp.dept), cat = intParam(sp.cat), ent = intParam(sp.entity), acct = intParam(sp.account);
  const cond = sql`${bu ? sql`AND l.bu_id = ${bu}` : sql``} ${dept ? sql`AND l.department_id = ${dept}` : sql``} ${cat ? sql`AND l.category_id = ${cat}` : sql``} ${ent ? sql`AND l.entity_id = ${ent}` : sql``}`;
  const rows = basis === 'accrual'
    ? await sql`SELECT l.accrual_month AS date, l.source, l.source_id, l.source_date, l.description, l.amount, l.memo, b.name AS bu, d.name AS dept, c.name AS cat
        FROM v_accrual_lines l JOIN business_units b ON b.id=l.bu_id JOIN expense_categories c ON c.id=l.category_id LEFT JOIN departments d ON d.id=l.department_id
        WHERE l.accrual_month >= ${p.from} AND l.accrual_month < ${p.to} ${cond} ORDER BY l.accrual_month, l.source_date, l.allocation_id LIMIT 5000`
    : await sql`SELECT l.paid_date AS date, l.kind AS source, l.bank_txn_id AS source_id, l.paid_date AS source_date, l.description, l.amount, '' AS memo, b.name AS bu, d.name AS dept, c.name AS cat
        FROM v_cash_paid_lines l JOIN business_units b ON b.id=l.bu_id JOIN expense_categories c ON c.id=l.category_id LEFT JOIN departments d ON d.id=l.department_id
        WHERE l.paid_date >= ${p.from} AND l.paid_date < ${p.to} ${cond} ${acct ? sql`AND l.bank_account_id = ${acct}` : sql``} ORDER BY l.paid_date, l.bank_txn_id LIMIT 5000`;
  const total = rows.reduce((s, r) => s + Number(r.amount), 0);
  const srcLabel: Record<string, string> = { bank: 'Bank', card: 'Card', accrual: 'Accrual', direct: 'Bank', accrual_payment: 'Accrual paid', card_settlement: 'Card bill', deducted: 'Deducted' };
  const keep = (k: string) => { const v = str(sp[k]); return v ? `&${k}=${encodeURIComponent(v)}` : ''; };
  const baseQs = `month=${month}&tab=ledger${keep('fy')}${keep('q')}${keep('pm')}${keep('bu')}${keep('dept')}${keep('cat')}${keep('entity')}${keep('account')}`;
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>{basis === 'accrual' ? 'Accrued operating expenses' : 'Operating cash paid'} · {fy ? p.label : monthLabel(month)}</h2>
          <div className="muted small">{basis === 'accrual' ? 'Every allocation counted in its accrual month.' : 'Payments by the date the money left. Card bills and accrual payments are attributed in proportion to what they paid.'}{fy ? <> · <Link href={`/expenses?month=${month}&tab=ledger&basis=${basis}`}>back to {monthLabel(month)}</Link></> : null}</div></div>
        <div className="toolbar">
          <Link className={`btn sm ${basis === 'accrual' ? '' : 'ghost'}`} href={`/expenses?${baseQs}`}>Accrual basis</Link>
          <Link className={`btn sm ${basis === 'cash' ? '' : 'ghost'}`} href={`/expenses?${baseQs}&basis=cash`}>Cash basis</Link>
        </div>
      </div>
      <div style={{ marginBottom: 12 }}><FilterBar filters={[
        { name: 'entity', label: 'Entity', allLabel: 'All', options: ref.entities.map((x) => ({ value: String(x.id), label: x.short_name || x.name })) },
        { name: 'bu', label: 'Business unit', allLabel: 'All', options: ref.bus.map((x) => ({ value: String(x.id), label: x.name })) },
        { name: 'dept', label: 'Department', allLabel: 'All', options: ref.departments.map((x) => ({ value: String(x.id), label: x.name })) },
        { name: 'cat', label: 'Category', allLabel: 'All', options: ref.categories.map((x) => ({ value: String(x.id), label: x.name })) },
      ]} /></div>
      <div className="table-wrap"><table>
        <thead><tr><th>{basis === 'accrual' ? 'Accrual month' : 'Paid on'}</th><th>Source</th><th>Txn date</th><th>Description</th><th>Business unit</th><th>Department</th><th>Category</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={8} className="empty">No entries.</td></tr>}
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="nowrap">{basis === 'accrual' ? monthLabel(String(r.date).slice(0, 7)) : fmtDate(r.date)}</td>
              <td><span className="pill">{srcLabel[r.source] ?? r.source}</span></td>
              <td className="nowrap small">{r.source_date ? fmtDate(r.source_date) : ''}</td>
              <td className="desc" title={r.description}>{r.description}{r.memo ? <span className="muted"> · {r.memo}</span> : ''}</td>
              <td>{r.bu}</td><td>{r.dept ?? '—'}</td><td>{r.cat}</td><td className="num">{money(r.amount)}</td>
            </tr>
          ))}
          {rows.length > 0 && <tr className="total"><td colSpan={7}>Total ({rows.length} lines)</td><td className="num">{money(total)}</td></tr>}
        </tbody>
      </table></div>
      {fy && <p className="muted small">Period: {p.label} ({fyLabel(fy)}).</p>}
    </div>
  );
}
