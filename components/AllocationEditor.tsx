'use client';
import { money } from '@/lib/format';

export type Opt = { id: number; name: string; active?: boolean };
export type EditLine = { bu_id: number | ''; department_id: number | ''; category_id: number | ''; accrual_month: string; amount: string; memo: string };
export const emptyLine = (month: string, amount = ''): EditLine => ({ bu_id: '', department_id: '', category_id: '', accrual_month: month, amount, memo: '' });
export const toApiLines = (ls: EditLine[]) => ls.map((l) => ({ bu_id: Number(l.bu_id), department_id: l.department_id === '' ? null : Number(l.department_id), category_id: Number(l.category_id), accrual_month: l.accrual_month, amount: Number(l.amount), memo: l.memo }));

export function DimSelect({ label, value, opts, onChange, optional }: { label: string; value: number | ''; opts: Opt[]; onChange: (v: number | '') => void; optional?: boolean }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}>
      <option value="">{optional ? `— ${label} —` : `${label}…`}</option>
      {opts.filter((o) => o.active !== false || o.id === value).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}

export default function AllocationEditor({ total, lines, onChange, bus, departments, categories }:
  { total: number; lines: EditLine[]; onChange: (l: EditLine[]) => void; bus: Opt[]; departments: Opt[]; categories: Opt[] }) {
  const sum = lines.reduce((s, l) => s + Math.round((Number(l.amount) || 0) * 100), 0) / 100;
  const remaining = Math.round((total - sum) * 100) / 100;
  const set = (i: number, p: Partial<EditLine>) => onChange(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  function splitEvenly() {
    const n = lines.length; const c = Math.round(total * 100); const base = Math.floor(c / n);
    onChange(lines.map((l, i) => ({ ...l, amount: ((base + (i < c - base * n ? 1 : 0)) / 100).toFixed(2) })));
  }
  return (
    <div>
      <div className="table-wrap"><table className="small">
        <thead><tr><th>Business unit</th><th>Department</th><th>Expense category</th><th>Accrual month</th><th className="num">Amount</th><th>Memo</th><th></th></tr></thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td><DimSelect label="Business unit" value={l.bu_id} opts={bus} onChange={(v) => set(i, { bu_id: v })} /></td>
              <td><DimSelect label="Department" value={l.department_id} opts={departments} onChange={(v) => set(i, { department_id: v })} optional /></td>
              <td><DimSelect label="Category" value={l.category_id} opts={categories} onChange={(v) => set(i, { category_id: v })} /></td>
              <td><input type="month" aria-label="Accrual month" value={l.accrual_month} onChange={(e) => set(i, { accrual_month: e.target.value })} style={{ width: 140 }} /></td>
              <td className="num"><input className="amt" inputMode="decimal" aria-label={`Line ${i + 1} amount`} value={l.amount} onChange={(e) => set(i, { amount: e.target.value.replace(/[₹,\s]/g, '') })} style={{ width: 120 }} /></td>
              <td><input aria-label="Memo" value={l.memo} onChange={(e) => set(i, { memo: e.target.value })} style={{ width: 120 }} /></td>
              <td>{lines.length > 1 && <button className="btn ghost sm" onClick={() => onChange(lines.filter((_, j) => j !== i))} aria-label={`Remove line ${i + 1}`}>✕</button>}</td>
            </tr>
          ))}
          <tr className="total"><td colSpan={4}>Allocated {money(sum)} of {money(total)}</td>
            <td className={`num ${remaining === 0 ? 'pos' : 'neg'}`}>{remaining === 0 ? 'Balanced ✓' : `${money(remaining)} left`}</td><td colSpan={2} /></tr>
        </tbody>
      </table></div>
      <div className="toolbar mt">
        <button className="btn ghost sm" onClick={() => onChange([...lines, emptyLine(lines[lines.length - 1]?.accrual_month ?? '', remaining > 0 ? remaining.toFixed(2) : '')])}>+ Add line</button>
        <button className="btn ghost sm" onClick={splitEvenly}>Split evenly</button>
        {remaining !== 0 && lines.length > 0 && <button className="btn ghost sm" onClick={() => set(lines.length - 1, { amount: ((Number(lines[lines.length - 1].amount) || 0) + remaining).toFixed(2) })}>Put remainder on last line</button>}
      </div>
    </div>
  );
}

export function balanced(lines: EditLine[], total: number) {
  return lines.length > 0 && lines.every((l) => l.bu_id !== '' && l.category_id !== '' && l.accrual_month && Number(l.amount) > 0)
    && lines.reduce((s, l) => s + Math.round(Number(l.amount) * 100), 0) === Math.round(total * 100);
}
