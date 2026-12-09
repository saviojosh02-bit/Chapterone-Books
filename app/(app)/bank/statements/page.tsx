import SectionTabs from '@/components/SectionTabs';
import Link from 'next/link';
import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import MonthPicker from '@/components/MonthPicker';
import FilterBar from '@/components/FilterBar';
import ImportWizard from '@/components/ImportWizard';
import ImportsHistory from '@/components/ImportsHistory';
import BankTable, { type BankRow } from './BankTable';
import { refData } from '@/lib/metrics';
import { monthLabel, monthStart, nextMonthStart } from '@/lib/months';
import { money } from '@/lib/format';
import { intParam, monthParam, type SP } from '@/lib/params';

export default async function BankStatements({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const month = monthParam(sp.month);
  const acct = intParam(sp.account);
  const ref = await refData();
  const rows = await sql<BankRow[]>`
    SELECT bt.id, bt.txn_date, bt.orig_date, bt.description, bt.reference, bt.orig_amount, bt.amount, bt.raw, bt.source_row, bt.category, bt.bank_account_id,
           si.filename, ba.name AS account, ws.unmapped AS split_unmapped
    FROM bank_transactions bt JOIN bank_accounts ba ON ba.id = bt.bank_account_id
    LEFT JOIN statement_imports si ON si.id = bt.import_id
    LEFT JOIN v_withdrawal_split ws ON ws.bank_txn_id = bt.id
    WHERE bt.txn_date >= ${monthStart(month)} AND bt.txn_date < ${nextMonthStart(month)} ${acct ? sql`AND bt.bank_account_id = ${acct}` : sql``}
    ORDER BY bt.txn_date, bt.id`;
  const imports = await sql`
    SELECT si.id, si.filename, ba.name AS account, si.rows_imported, si.rows_skipped, si.rows_duplicate, si.created_at, u.name AS by
    FROM statement_imports si JOIN bank_accounts ba ON ba.id = si.bank_account_id LEFT JOIN users u ON u.id = si.imported_by
    WHERE si.kind = 'bank' ORDER BY si.created_at DESC LIMIT 20`;
  const dep = rows.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0);
  const wd = rows.filter((r) => r.amount < 0).reduce((s, r) => s - r.amount, 0);
  const active = ref.bankAccounts.filter((a) => a.active);
  return (
    <>
      <SectionTabs tabs={[{ href: '/bank', label: 'Bank overview' }, { href: '/bank/statements', label: 'Bank statements' }, { href: '/cards', label: 'Credit card statements' }]} />
      <div className="page-head">
        <div><div className="eyebrow">Bank statements</div><h1>{monthLabel(month)}</h1><p>Every transaction keeps its original date, description, reference and amount so each mapping traces back to the statement.</p></div>
        <div className="toolbar"><MonthPicker month={month} /><ImportWizard kind="bank" accounts={active} /></div>
      </div>
      {!ref.bankAccounts.length && <div className="notice warn">No bank accounts yet. <Link href="/settings">Add one in Settings</Link> before importing.</div>}
      <div className="card">
        <div className="card-head">
          <div className="toolbar"><span className="pill">{rows.length} transactions</span><span className="pill ok">In {money(dep)}</span><span className="pill bad">Out {money(wd)}</span></div>
          <FilterBar filters={[{ name: 'account', label: 'Account', allLabel: 'All accounts', options: ref.bankAccounts.map((a) => ({ value: String(a.id), label: a.name })) }]} />
        </div>
        <BankTable rows={rows} month={month} />
      </div>
      <div className="card section"><h2 style={{ marginBottom: 10 }}>Recent imports</h2><ImportsHistory imports={imports as never} isAdmin={user.role === 'admin'} /></div>
    </>
  );
}
