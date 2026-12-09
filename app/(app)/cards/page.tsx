import SectionTabs from '@/components/SectionTabs';
import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import MonthPicker from '@/components/MonthPicker';
import FilterBar from '@/components/FilterBar';
import ImportWizard from '@/components/ImportWizard';
import ImportsHistory from '@/components/ImportsHistory';
import CardTables, { type CardRow } from './CardTables';
import { refData } from '@/lib/metrics';
import { monthLabel, monthStart, nextMonthStart } from '@/lib/months';
import { money } from '@/lib/format';
import { intParam, monthParam, type SP } from '@/lib/params';

export default async function Cards({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const month = monthParam(sp.month);
  const acct = intParam(sp.account);
  const ref = await refData();
  const rows = await sql<CardRow[]>`
    SELECT ct.id, ct.txn_date, ct.orig_date, ct.description, ct.reference, ct.orig_amount, ct.amount, ct.raw, ct.source_row, ct.txn_type, ct.category,
           si.filename, ca.name AS account,
           coalesce((SELECT sum(amount) FROM card_settlements WHERE card_txn_id = ct.id),0)::numeric AS settled,
           (SELECT string_agg(b.name || coalesce(' · ' || d.name,'') || ' · ' || c.name, '; ' ORDER BY a.id)
              FROM allocations a JOIN business_units b ON b.id=a.bu_id JOIN expense_categories c ON c.id=a.category_id LEFT JOIN departments d ON d.id=a.department_id
              WHERE a.card_txn_id = ct.id) AS allocs
    FROM card_transactions ct JOIN card_accounts ca ON ca.id = ct.card_account_id LEFT JOIN statement_imports si ON si.id = ct.import_id
    WHERE ct.txn_date >= ${monthStart(month)} AND ct.txn_date < ${nextMonthStart(month)} ${acct ? sql`AND ct.card_account_id = ${acct}` : sql``}
    ORDER BY ct.txn_date, ct.id`;
  const imports = await sql`
    SELECT si.id, si.filename, ca.name AS account, si.rows_imported, si.rows_skipped, si.rows_duplicate, si.created_at, u.name AS by
    FROM statement_imports si JOIN card_accounts ca ON ca.id = si.card_account_id LEFT JOIN users u ON u.id = si.imported_by
    WHERE si.kind = 'card' ORDER BY si.created_at DESC LIMIT 20`;
  const t = (k: string) => rows.filter((r) => r.txn_type === k).reduce((s, r) => s + r.amount, 0);
  const unmapped = rows.filter((r) => r.txn_type !== 'payment' && !r.category).length;
  return (
    <>
      <SectionTabs tabs={[{ href: '/bank', label: 'Bank overview' }, { href: '/bank/statements', label: 'Bank statements' }, { href: '/cards', label: 'Credit card statements' }]} />
      <div className="page-head">
        <div><div className="eyebrow">Credit card statements</div><h1>{monthLabel(month)}</h1><p>Purchases, refunds and payments are kept apart. Purchases become accrued expense when mapped. Bill payments are matched from the bank side.</p></div>
        <div className="toolbar"><MonthPicker month={month} /><ImportWizard kind="card" accounts={ref.cardAccounts.filter((a) => a.active)} /></div>
      </div>
      {!ref.cardAccounts.length && <div className="notice warn">No cards yet. <Link href="/settings">Add one in Settings</Link> before importing.</div>}
      <div className="grid g4">
        <div className="stat accent"><div className="label">Purchases</div><div className="value">{money(t('purchase'), { whole: true })}</div></div>
        <div className="stat"><div className="label">Refunds</div><div className="value">{money(t('refund'), { whole: true })}</div></div>
        <div className="stat"><div className="label">Payments</div><div className="value">{money(t('payment'), { whole: true })}</div></div>
        <Link className={`stat ${unmapped ? 'alert' : ''}`} href={`/expenses?month=${month}`}><span className="go">→</span><div className="label">Awaiting mapping</div><div className="value">{unmapped}</div></Link>
      </div>
      <div className="row section"><FilterBar filters={[{ name: 'account', label: 'Card', allLabel: 'All cards', options: ref.cardAccounts.map((a) => ({ value: String(a.id), label: a.name })) }]} /></div>
      <CardTables rows={rows} month={month} />
      <div className="card section"><h2 style={{ marginBottom: 10 }}>Recent imports</h2><ImportsHistory imports={imports as never} isAdmin={user.role === 'admin'} /></div>
    </>
  );
}
