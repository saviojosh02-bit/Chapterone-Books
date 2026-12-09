'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/components/useApi';
import TxnDetail from '@/components/TxnDetail';
import AllocationEditor, { balanced, DimSelect, emptyLine, toApiLines, type EditLine, type Opt } from '@/components/AllocationEditor';
import { money, fmtDate } from '@/lib/format';
import { BANK_WITHDRAWAL_CATS, CARD_CATS } from '@/lib/labels';

export type QRow = {
  key: string; kind: 'bank' | 'card'; id: number; txn_date: string; orig_date: string; description: string; reference: string; orig_amount: string;
  amount: number; signed_amount: number; raw: Record<string, unknown>; source_row: number | null; filename: string | null; account: string;
  txn_type: string | null; category: string | null; allocs: { bu_id: number; department_id: number | null; category_id: number; accrual_month: string; amount: number; memo: string; label: string }[] | null;
  unlinked: number | null; links: { id: number; amount: number }[] | null;
};
export type OpenAccrual = { id: number; vendor: string; description: string; accrual_month: string; amount: number; outstanding: number; entity: string };
export type OpenCharge = { id: number; card_account_id: number; account: string; txn_date: string; description: string; txn_type: string; amount: number; outstanding: number; category: string | null };
type Ref = { bus: Opt[]; departments: Opt[]; categories: Opt[]; cardAccounts: Opt[] };

export default function Queue({ rows, refd, accruals, charges, month, focus, scope }:
  { rows: QRow[]; refd: Ref; accruals: OpenAccrual[]; charges: OpenCharge[]; month: string; focus?: string; scope: string }) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [bulk, setBulk] = useState<{ action: string; bu_id: number | ''; department_id: number | ''; category_id: number | ''; accrual_month: string }>({ action: 'operating', bu_id: '', department_id: '', category_id: '', accrual_month: '' });
  const [drawer, setDrawer] = useState<{ mode: 'split' | 'accrual' | 'settle' | 'detail'; row: QRow } | null>(null);

  useEffect(() => {
    if (!focus) return;
    const r = rows.find((x) => x.key === focus);
    if (r) { setSel(new Set([r.key])); document.getElementById(`row-${r.key}`)?.scrollIntoView({ block: 'center' }); }
  }, [focus, rows]);

  const selected = rows.filter((r) => sel.has(r.key));
  const selTotal = selected.reduce((s, r) => s + r.signed_amount, 0);
  const anyCard = selected.some((r) => r.kind === 'card');

  async function applyBulk() {
    setErr(''); setOk(''); setBusy(true);
    try {
      await api('/api/expenses/map', {
        items: selected.map((r) => ({ kind: r.kind, id: r.id })), action: bulk.action,
        allocation: bulk.action === 'operating' ? { bu_id: bulk.bu_id, department_id: bulk.department_id || null, category_id: bulk.category_id, accrual_month: bulk.accrual_month || null } : undefined,
      });
      setOk(`Updated ${selected.length} transaction${selected.length > 1 ? 's' : ''}.`); setSel(new Set()); router.refresh(); setBulk((b) => ({ ...b, accrual_month: '' }));
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function clearOne(r: QRow) {
    setErr('');
    try { await api('/api/expenses/map', { items: [{ kind: r.kind, id: r.id }], action: 'clear' }); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }

  const status = (r: QRow) => {
    if (!r.category) return <span className="pill warn">Awaiting mapping</span>;
    if (r.kind === 'card') return r.category === 'operating'
      ? <span className="pill ok" title={r.allocs?.map((a) => a.label).join('\n')}>{r.allocs && r.allocs.length > 1 ? `Split ×${r.allocs.length}` : r.allocs?.[0]?.label}</span>
      : <span className="pill grey">{CARD_CATS[r.category]}</span>;
    if (r.category === 'operating_expense') return <span className="pill ok" title={r.allocs?.map((a) => a.label).join('\n')}>{r.allocs && r.allocs.length > 1 ? `Split ×${r.allocs.length}` : r.allocs?.[0]?.label}</span>;
    if (r.category === 'card_settlement') return <span className={`pill ${(r.unlinked ?? 0) > 0.004 ? 'warn' : 'sky'}`}>Card bill{(r.unlinked ?? 0) > 0.004 ? ` · ${money(r.unlinked)} unlinked` : ' · fully linked'}</span>;
    if (r.category === 'accrual_payment') return <span className="pill sky">Pays accrued expense</span>;
    return <span className="pill grey">{BANK_WITHDRAWAL_CATS[r.category]}</span>;
  };

  return (
    <>
      {err && <div className="notice err">{err}</div>}
      {ok && <div className="notice ok">{ok}</div>}
      {selected.length > 0 && (
        <div className="card" style={{ position: 'sticky', top: 8, zIndex: 5, marginBottom: 14, borderColor: 'var(--sky)' }}>
          <div className="row">
            <div><div className="eyebrow">Bulk classify</div><strong>{selected.length} selected · {money(selTotal)}</strong></div>
            <div className="field"><label>Classification</label>
              <select aria-label="Bulk action" value={bulk.action} onChange={(e) => setBulk({ ...bulk, action: e.target.value })}>
                <option value="operating">Operating expense</option>
                <option value="non_operating">Non-operating</option>
                {!anyCard && <option value="internal_transfer">Internal transfer</option>}
                <option value="clear">Clear mapping</option>
              </select></div>
            {bulk.action === 'operating' && (<>
              <div className="field"><label>Business unit</label><DimSelect label="Business unit" value={bulk.bu_id} opts={refd.bus} onChange={(v) => setBulk({ ...bulk, bu_id: v })} /></div>
              <div className="field"><label>Department</label><DimSelect label="Department" value={bulk.department_id} opts={refd.departments} onChange={(v) => setBulk({ ...bulk, department_id: v })} optional /></div>
              <div className="field"><label>Expense category</label><DimSelect label="Category" value={bulk.category_id} opts={refd.categories} onChange={(v) => setBulk({ ...bulk, category_id: v })} /></div>
              <div className="field"><label>Accrual month</label><input type="month" aria-label="Bulk accrual month" value={bulk.accrual_month} onChange={(e) => setBulk({ ...bulk, accrual_month: e.target.value })} title="Blank = each transaction's own month" /></div>
            </>)}
            <button className="btn" onClick={applyBulk} disabled={busy || (bulk.action === 'operating' && (bulk.bu_id === '' || bulk.category_id === ''))}>Apply</button>
            <button className="btn ghost" onClick={() => setSel(new Set())}>Cancel</button>
          </div>
          {bulk.action === 'operating' && <div className="muted small" style={{ marginTop: 6 }}>Each transaction gets one allocation for its full amount. Leave accrual month blank to use each transaction’s own month.</div>}
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead><tr>
            <th><input type="checkbox" aria-label="Select all" checked={rows.length > 0 && sel.size === rows.length} onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.key)) : new Set())} /></th>
            <th>Source</th><th>Date</th><th>Description</th><th className="num">Amount</th><th>Status</th><th>Actions</th>
          </tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="empty">{scope === 'awaiting' ? 'Nothing awaiting mapping for this period. ✓' : 'No withdrawals or card charges in this period.'}</td></tr>}
            {rows.map((r) => (
              <tr key={r.key} id={`row-${r.key}`} className={sel.has(r.key) ? 'sel' : ''}>
                <td><input type="checkbox" aria-label={`Select ${r.description}`} checked={sel.has(r.key)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(r.key); else s.delete(r.key); setSel(s); }} /></td>
                <td className="nowrap small">{r.kind === 'bank' ? <span className="pill">Bank</span> : <span className="pill sky">Card{r.txn_type === 'refund' ? ' refund' : ''}</span>}<div className="muted">{r.account}</div></td>
                <td className="nowrap">{fmtDate(r.txn_date)}</td>
                <td className="desc"><button className="linkbtn" style={{ textDecoration: 'none', fontWeight: 400, color: 'var(--ink)' }} title={r.description} onClick={() => setDrawer({ mode: 'detail', row: r })}>{r.description}</button>
                  {r.reference && <div className="muted small">{r.reference}</div>}</td>
                <td className={`num ${r.signed_amount < 0 ? 'pos' : ''}`}>{money(r.signed_amount)}</td>
                <td>{status(r)}</td>
                <td className="nowrap">
                  <button className="btn ghost sm" onClick={() => setDrawer({ mode: 'split', row: r })}>{r.allocs?.length ? 'Edit split' : 'Split'}</button>{' '}
                  {r.kind === 'bank' && <><button className="btn ghost sm" onClick={() => setDrawer({ mode: 'accrual', row: r })}>Pays accrual</button>{' '}
                    <button className="btn ghost sm" onClick={() => setDrawer({ mode: 'settle', row: r })}>{r.category === 'card_settlement' ? 'Edit card links' : 'Card bill'}</button>{' '}</>}
                  {r.category && <button className="btn ghost sm" onClick={() => clearOne(r)} title="Clear mapping">Clear</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {drawer?.mode === 'detail' && <TxnDetail t={drawer.row} onClose={() => setDrawer(null)} />}
      {drawer?.mode === 'split' && <SplitDrawer row={drawer.row} refd={refd} month={month} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); router.refresh(); }} />}
      {drawer?.mode === 'accrual' && <AccrualLinkDrawer row={drawer.row} accruals={accruals} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); router.refresh(); }} />}
      {drawer?.mode === 'settle' && <SettlementDrawer row={drawer.row} charges={charges} cardAccounts={refd.cardAccounts} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); router.refresh(); }} />}
    </>
  );
}

function Shell({ title, row, onClose, children }: { title: string; row: QRow; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer" role="dialog" aria-label={title}>
        <button className="btn ghost sm close" onClick={onClose}>Close</button>
        <div className="eyebrow">{title}</div>
        <h2 style={{ margin: '4px 0' }}>{money(row.amount)}</h2>
        <div className="muted">{fmtDate(row.txn_date)} · {row.description}</div>
        <div className="muted small">{row.account}{row.reference ? ` · Ref ${row.reference}` : ''}{row.filename ? ` · ${row.filename} row ${row.source_row}` : ''}</div>
        <div style={{ marginTop: 16 }}>{children}</div>
      </div>
    </div>
  );
}

function SplitDrawer({ row, refd, onClose, onSaved }: { row: QRow; refd: Ref; month: string; onClose: () => void; onSaved: () => void }) {
  const m = row.txn_date.slice(0, 7);
  const [lines, setLines] = useState<EditLine[]>(row.allocs?.length
    ? row.allocs.map((a) => ({ bu_id: a.bu_id, department_id: a.department_id ?? '', category_id: a.category_id, accrual_month: a.accrual_month.slice(0, 7), amount: Math.abs(a.amount).toFixed(2), memo: a.memo }))
    : [emptyLine(m, row.amount.toFixed(2))]);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setErr('');
    try { await api('/api/expenses/split', { kind: row.kind, id: row.id, lines: toApiLines(lines) }); onSaved(); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <Shell title={row.txn_type === 'refund' ? 'Map card refund' : 'Map & split expense'} row={row} onClose={onClose}>
      <p className="muted small">Allocate this {row.txn_type === 'refund' ? 'refund (it reduces expense)' : 'transaction'} across business units, departments and categories. Pick the accrual month the expense belongs to. Lines must add up to the full amount.</p>
      {err && <div className="notice err">{err}</div>}
      <AllocationEditor total={row.amount} lines={lines} onChange={setLines} bus={refd.bus} departments={refd.departments} categories={refd.categories} />
      <div className="toolbar mt"><button className="btn" disabled={busy || !balanced(lines, row.amount)} onClick={save}>{busy ? 'Saving…' : 'Save allocation'}</button></div>
    </Shell>
  );
}

function AccrualLinkDrawer({ row, accruals, onClose, onSaved }: { row: QRow; accruals: OpenAccrual[]; onClose: () => void; onSaved: () => void }) {
  const existing = new Map((row.category === 'accrual_payment' ? row.links ?? [] : []).map((l) => [l.id, l.amount]));
  const [amts, setAmts] = useState<Record<number, string>>(Object.fromEntries([...existing].map(([k, v]) => [k, v.toFixed(2)])));
  const [err, setErr] = useState('');
  const list = accruals.filter((a) => a.outstanding > 0.004 || existing.has(a.id));
  const total = Object.values(amts).reduce((s, v) => s + Math.round((Number(v) || 0) * 100), 0) / 100;
  async function save() {
    setErr('');
    try { await api('/api/expenses/accrual-payment', { bank_txn_id: row.id, links: Object.entries(amts).filter(([, v]) => Number(v) > 0).map(([k, v]) => ({ accrued_expense_id: Number(k), amount: Number(v) })) }); onSaved(); }
    catch (e) { setErr((e as Error).message); }
  }
  return (
    <Shell title="Link payment to accrued expense" row={row} onClose={onClose}>
      <p className="muted small">The expense was already counted in its accrual month. Linking adds this payment to operating cash paid in {fmtDate(row.txn_date).slice(3)} and adds no new expense.</p>
      {err && <div className="notice err">{err}</div>}
      {list.length === 0 ? <div className="empty">No outstanding accrued expenses. Add one in the Accrued expenses tab.</div> : (
        <table className="small"><thead><tr><th></th><th>Vendor</th><th>Accrual month</th><th>Entity</th><th className="num">Amount</th><th className="num">Outstanding</th><th className="num">Pay now</th></tr></thead>
          <tbody>{list.map((a) => {
            const out = a.outstanding + (existing.get(a.id) ?? 0);
            return (
              <tr key={a.id}>
                <td><input type="checkbox" aria-label={`Link ${a.vendor}`} checked={a.id in amts} onChange={(e) => { const n = { ...amts }; if (e.target.checked) n[a.id] = Math.min(out, Math.max(0, row.amount - total)).toFixed(2); else delete n[a.id]; setAmts(n); }} /></td>
                <td>{a.vendor}<div className="muted">{a.description}</div></td><td>{a.accrual_month.slice(0, 7)}</td><td>{a.entity}</td>
                <td className="num">{money(a.amount)}</td><td className="num">{money(out)}</td>
                <td className="num">{a.id in amts && <input className="amt" aria-label={`Amount for ${a.vendor}`} value={amts[a.id]} onChange={(e) => setAmts({ ...amts, [a.id]: e.target.value })} style={{ width: 110 }} />}</td>
              </tr>);
          })}</tbody></table>
      )}
      <p className={Math.round(total * 100) === Math.round(row.amount * 100) ? 'pos' : 'neg'}>Linked {money(total)} of {money(row.amount)}</p>
      <button className="btn" onClick={save} disabled={Math.round(total * 100) !== Math.round(row.amount * 100)}>Save link</button>
    </Shell>
  );
}

function SettlementDrawer({ row, charges, cardAccounts, onClose, onSaved }: { row: QRow; charges: OpenCharge[]; cardAccounts: Opt[]; onClose: () => void; onSaved: () => void }) {
  const existing = new Map((row.category === 'card_settlement' ? row.links ?? [] : []).map((l) => [l.id, Math.abs(l.amount)]));
  const [amts, setAmts] = useState<Record<number, string>>(Object.fromEntries([...existing].map(([k, v]) => [k, v.toFixed(2)])));
  const [card, setCard] = useState<number | ''>(''); const [upTo, setUpTo] = useState(row.txn_date);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const list = useMemo(() => charges.map((c) => ({ ...c, avail: c.outstanding + (existing.get(c.id) ?? 0) }))
    .filter((c) => (c.avail > 0.004 || existing.has(c.id)) && (card === '' || c.card_account_id === card) && c.txn_date <= upTo), [charges, card, upTo]); // eslint-disable-line react-hooks/exhaustive-deps
  const signOf = (id: number) => (charges.find((c) => c.id === id)?.txn_type === 'refund' ? -1 : 1);
  const total = Object.entries(amts).reduce((s, [k, v]) => s + signOf(Number(k)) * Math.round((Number(v) || 0) * 100), 0) / 100;
  const remainder = Math.round((row.amount - total) * 100) / 100;
  function selectAllShown() {
    const n = { ...amts }; for (const c of list) if (!(c.id in n)) n[c.id] = c.avail.toFixed(2); setAmts(n);
  }
  async function save() {
    setErr(''); setBusy(true);
    try { await api('/api/expenses/settlement', { bank_txn_id: row.id, links: Object.entries(amts).filter(([, v]) => Number(v) > 0).map(([k, v]) => ({ card_txn_id: Number(k), amount: Number(v) })) }); onSaved(); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <Shell title="Card bill settlement" row={row} onClose={onClose}>
      <p className="muted small">Pick the card charges this payment settles, in full or in part. The charges stay as accrued expense in the month they were incurred. This payment counts as operating cash paid in the month it left the bank, so it adds no new expense.</p>
      {err && <div className="notice err">{err}</div>}
      <div className="row">
        <div className="field"><label>Card</label><select value={card} onChange={(e) => setCard(e.target.value === '' ? '' : Number(e.target.value))}><option value="">All cards</option>{cardAccounts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="field"><label>Charges up to</label><input type="date" value={upTo} onChange={(e) => setUpTo(e.target.value)} /></div>
        <button className="btn ghost sm" onClick={selectAllShown}>Select all shown</button>
        <button className="btn ghost sm" onClick={() => setAmts({})}>Clear selection</button>
      </div>
      <div className="table-wrap mt" style={{ maxHeight: '46vh', overflowY: 'auto' }}>
        <table className="small"><thead><tr><th></th><th>Date</th><th>Description</th><th>Mapping</th><th className="num">Charge</th><th className="num">Unsettled</th><th className="num">Settle</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={7} className="empty">No unsettled card charges match.</td></tr>}
            {list.map((c) => (
              <tr key={c.id} className={c.id in amts ? 'sel' : ''}>
                <td><input type="checkbox" aria-label={`Settle ${c.description}`} checked={c.id in amts} onChange={(e) => { const n = { ...amts }; if (e.target.checked) n[c.id] = c.avail.toFixed(2); else delete n[c.id]; setAmts(n); }} /></td>
                <td className="nowrap">{fmtDate(c.txn_date)}</td>
                <td className="desc" title={c.description}>{c.description}<div className="muted">{c.account}</div></td>
                <td>{c.category === 'operating' ? <span className="pill ok">Operating</span> : c.category === 'non_operating' ? <span className="pill grey">Non-op</span> : <span className="pill warn">Unmapped</span>}</td>
                <td className={`num ${c.txn_type === 'refund' ? 'pos' : ''}`}>{c.txn_type === 'refund' ? '−' : ''}{money(c.amount)}</td>
                <td className="num">{money(c.avail)}</td>
                <td className="num">{c.id in amts && <input className="amt" aria-label={`Settle amount ${c.id}`} value={amts[c.id]} onChange={(e) => setAmts({ ...amts, [c.id]: e.target.value })} style={{ width: 110 }} />}</td>
              </tr>
            ))}
          </tbody></table>
      </div>
      <table className="mt"><tbody>
        <tr><td>Bank payment</td><td className="num">{money(row.amount)}</td></tr>
        <tr><td>Linked to card charges (net of refunds)</td><td className="num">{money(total)}</td></tr>
        <tr className="total"><td>Not yet linked</td><td className={`num ${remainder < 0 ? 'neg' : ''}`}>{money(remainder)}</td></tr>
      </tbody></table>
      {remainder > 0 && <p className="muted small">You can save with an unlinked remainder. It shows as unmapped until you link the rest.</p>}
      <div className="toolbar mt"><button className="btn" disabled={busy || remainder < 0 || total < 0} onClick={save}>{busy ? 'Saving…' : 'Save settlement'}</button></div>
    </Shell>
  );
}
