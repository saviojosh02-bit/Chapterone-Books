'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/components/useApi';
import AllocationEditor, { balanced, emptyLine, toApiLines, type EditLine, type Opt } from '@/components/AllocationEditor';
import { money, fmtDate } from '@/lib/format';

export type AccrualRow = {
  id: number; entity_id: number; entity: string; vendor: string; description: string; accrual_month: string; amount: number;
  paid_via: 'bank' | 'deducted'; paid_date: string | null; notes: string; paid: number;
  lines: { bu_id: number; department_id: number | null; category_id: number; accrual_month: string; amount: number; memo: string; label: string }[];
  payments: { bank_txn_id: number; txn_date: string; amount: number }[] | null;
};
type Ref = { entities: Opt[]; bus: Opt[]; departments: Opt[]; categories: Opt[] };
type Form = { id?: number; entity_id: number | ''; vendor: string; description: string; accrual_month: string; amount: string; paid_via: 'bank' | 'deducted'; paid_date: string; notes: string; lines: EditLine[] };

export default function Accruals({ rows, refd, month }: { rows: AccrualRow[]; refd: Ref; month: string }) {
  const router = useRouter();
  const [form, setForm] = useState<Form | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const blank = (): Form => ({ entity_id: refd.entities[0]?.id ?? '', vendor: '', description: '', accrual_month: month, amount: '', paid_via: 'bank', paid_date: '', notes: '', lines: [emptyLine(month)] });

  function razorpay() {
    const ppf = refd.categories.find((c) => c.name === 'Payment Processing Fees')?.id ?? '';
    const fin = refd.departments.find((d) => d.name === 'Finance')?.id ?? '';
    const bu = refd.bus[0]?.id ?? '';
    setForm({ ...blank(), vendor: 'Razorpay', description: `Processing fees + GST · ${month}`, paid_via: 'deducted', paid_date: `${month}-28`,
      lines: [{ ...emptyLine(month), bu_id: bu, department_id: fin, category_id: ppf, memo: 'Processing fee' },
              { ...emptyLine(month), bu_id: bu, department_id: fin, category_id: ppf, memo: 'GST on processing fee' }] });
  }
  function edit(r: AccrualRow) {
    setForm({ id: r.id, entity_id: r.entity_id, vendor: r.vendor, description: r.description, accrual_month: r.accrual_month.slice(0, 7), amount: r.amount.toFixed(2),
      paid_via: r.paid_via, paid_date: r.paid_date ?? '', notes: r.notes,
      lines: r.lines.map((l) => ({ bu_id: l.bu_id, department_id: l.department_id ?? '', category_id: l.category_id, accrual_month: l.accrual_month.slice(0, 7), amount: l.amount.toFixed(2), memo: l.memo })) });
  }
  async function save() {
    if (!form) return; setErr(''); setBusy(true);
    const total = form.lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
    const amount = form.amount ? Number(form.amount) : Math.round(total * 100) / 100;
    try {
      await api('/api/expenses/accruals', { ...form, amount, paid_date: form.paid_via === 'deducted' ? form.paid_date : null, lines: toApiLines(form.lines) });
      setForm(null); router.refresh();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function del(id: number) {
    if (!confirm('Delete this accrued expense?')) return;
    try { await api(`/api/expenses/accruals?id=${id}`, undefined, 'DELETE'); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  const total = form ? (form.amount ? Number(form.amount) : form.lines.reduce((s, l) => s + (Number(l.amount) || 0), 0)) : 0;

  return (
    <>
      {err && !form && <div className="notice err">{err}</div>}
      <div className="toolbar" style={{ marginBottom: 12 }}>
        <button className="btn" onClick={() => setForm(blank())}>+ Add accrued expense</button>
        <button className="btn ghost" onClick={razorpay}>+ Record Razorpay fees</button>
        <span className="muted small">Record a cost in the month it was incurred, before it’s paid. Link the bank payment later from the mapping queue (“Pays accrual”).</span>
      </div>
      <div className="table-wrap"><table>
        <thead><tr><th>Vendor</th><th>Accrual month</th><th>Entity</th><th>Allocation</th><th className="num">Amount</th><th className="num">Paid</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={8} className="empty">No accrued expenses for this period.</td></tr>}
          {rows.map((r) => {
            const outstanding = r.paid_via === 'deducted' ? 0 : r.amount - r.paid;
            return (
              <tr key={r.id}>
                <td><strong>{r.vendor}</strong><div className="muted small">{r.description}</div></td>
                <td>{r.accrual_month.slice(0, 7)}</td><td className="small">{r.entity}</td>
                <td className="small">{r.lines.map((l, i) => <div key={i}>{l.label} · {money(l.amount)}{l.memo ? <span className="muted"> ({l.memo})</span> : ''}</div>)}</td>
                <td className="num">{money(r.amount)}</td>
                <td className="num">{r.paid_via === 'deducted' ? <span className="muted small">deducted {r.paid_date ? fmtDate(r.paid_date) : ''}</span> : money(r.paid)}
                  {r.payments?.map((p) => <div key={p.bank_txn_id} className="muted small">{fmtDate(p.txn_date)} · {money(p.amount)}</div>)}</td>
                <td>{outstanding <= 0.004 ? <span className="pill ok">Paid</span> : r.paid > 0 ? <span className="pill warn">Part paid · {money(outstanding)} due</span> : <span className="pill warn">Unpaid</span>}</td>
                <td className="nowrap"><button className="btn ghost sm" onClick={() => edit(r)}>Edit</button> <button className="btn danger sm" onClick={() => del(r.id)}>Delete</button></td>
              </tr>);
          })}
        </tbody>
      </table></div>

      {form && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && setForm(null)}>
          <div className="drawer" role="dialog" aria-label="Accrued expense">
            <button className="btn ghost sm close" onClick={() => setForm(null)}>Close</button>
            <div className="eyebrow">{form.id ? 'Edit' : 'New'} accrued expense</div>
            <h2 style={{ margin: '4px 0 14px' }}>{form.vendor || 'Accrued expense'}</h2>
            {err && <div className="notice err">{err}</div>}
            <div className="grid g2">
              <div className="field"><label>Vendor</label><input aria-label="Vendor" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} /></div>
              <div className="field"><label>Entity</label><select aria-label="Entity" value={form.entity_id} onChange={(e) => setForm({ ...form, entity_id: Number(e.target.value) })}>{refd.entities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
              <div className="field"><label>Description</label><input aria-label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              <div className="field"><label>Accrual month</label><input type="month" aria-label="Accrual month for expense" value={form.accrual_month} onChange={(e) => setForm({ ...form, accrual_month: e.target.value, lines: form.lines.map((l) => ({ ...l, accrual_month: e.target.value })) })} /></div>
              <div className="field"><label>Total amount (blank = sum of lines)</label><input className="amt" aria-label="Total amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[₹,\s]/g, '') })} style={{ width: '100%' }} /></div>
              <div className="field"><label>How is it paid?</label>
                <select aria-label="Paid via" value={form.paid_via} onChange={(e) => setForm({ ...form, paid_via: e.target.value as Form['paid_via'] })}>
                  <option value="bank">From the bank (link the payment later)</option>
                  <option value="deducted">Deducted at source (e.g. gateway fees)</option></select></div>
              {form.paid_via === 'deducted' && <div className="field"><label>Deducted on</label><input type="date" aria-label="Deducted on" value={form.paid_date} onChange={(e) => setForm({ ...form, paid_date: e.target.value })} /></div>}
            </div>
            {form.paid_via === 'deducted' && <p className="muted small">Deducted amounts count as operating cash paid on that date. They are kept apart from the revenue totals you entered manually.</p>}
            <h3 className="mt" style={{ marginBottom: 8 }}>Allocation</h3>
            <AllocationEditor total={total} lines={form.lines} onChange={(lines) => setForm({ ...form, lines })} bus={refd.bus} departments={refd.departments} categories={refd.categories} />
            <div className="toolbar mt"><button className="btn" onClick={save} disabled={busy || !form.vendor || !(total > 0) || !balanced(form.lines, total)}>{busy ? 'Saving…' : 'Save accrued expense'}</button></div>
          </div>
        </div>
      )}
    </>
  );
}
