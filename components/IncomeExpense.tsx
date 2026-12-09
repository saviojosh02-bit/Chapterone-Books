import Link from 'next/link';
import BasisToggle from './BasisToggle';
import TrendChart from './TrendChart';
import { monthlySeries, type Filters } from '@/lib/metrics';
import { fyLabel, fyMonths, MONTHS_SHORT } from '@/lib/months';
import { money } from '@/lib/format';

/** Zoho-style "Income and Expense" card with Accrual / Cash switch and fiscal-year picker. */
export default async function IncomeExpense({ fy, basis, path, params, filters = {}, fyOptions }:
  { fy: number; basis: 'accrual' | 'cash'; path: string; params: Record<string, string | undefined>; filters?: Filters; fyOptions: number[] }) {
  const months = fyMonths(fy);
  const rows = await monthlySeries(months, filters);
  const inc = (r: (typeof rows)[number]) => (basis === 'accrual' ? r.invoices : r.cash);
  const exp = (r: (typeof rows)[number]) => (basis === 'accrual' ? r.accrued : r.paid);
  const data = rows.map((r) => ({ label: `${MONTHS_SHORT[Number(r.month.slice(5)) - 1]} ${r.month.slice(0, 4)}`, Income: inc(r), Expenses: exp(r) }));
  const tI = rows.reduce((t, r) => t + (inc(r) ?? 0), 0);
  const tE = rows.reduce((t, r) => t + (exp(r) ?? 0), 0);
  const fyHref = (y: number) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(params)) if (v && k !== 'fy') p.set(k, v); p.set('fy', String(y)); return `${path}?${p}`; };
  return (
    <div className="card">
      <div className="card-head">
        <h2>Income and Expense</h2>
        <div className="toolbar">
          <div className="fy-pick">
            {fyOptions.map((y) => <Link key={y} href={fyHref(y)} scroll={false} className={y === fy ? 'on' : ''}>{fyLabel(y)}</Link>)}
          </div>
          <BasisToggle basis={basis} path={path} params={params} />
        </div>
      </div>
      <div className="ie-totals">
        <div><span><span className="dot" style={{ background: 'var(--navy)' }} />Total income</span><strong>{money(tI)}</strong></div>
        <div><span><span className="dot" style={{ background: 'var(--sky)' }} />Total expenses</span><strong>{money(tE)}</strong></div>
        <div className="muted small">{basis === 'accrual'
          ? 'Accrual: invoices raised vs expenses in the month they belong to.'
          : 'Cash: cash received vs operating payments in the month money moved.'}</div>
      </div>
      <TrendChart data={data} series={[{ key: 'Income', name: 'Income', color: '#172F82' }, { key: 'Expenses', name: 'Expenses', color: '#00C3FF' }]} height={280} />
    </div>
  );
}
