'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/components/useApi';

type Ent = { id: number; name: string; short_name: string };
type Bu = { id: number; name: string };
type Vals = Record<string, { inv: string; cash: string }>; // key `${entity}|${bu}`

const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ml = (m: string) => `${MS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const addM = (m: string, n: number) => { let y = +m.slice(0, 4), mo = +m.slice(5) - 1 + n; y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12; return `${y}-${String(mo + 1).padStart(2, '0')}`; };
const fyOf = (m: string) => (+m.slice(5) >= 4 ? +m.slice(0, 4) : +m.slice(0, 4) - 1);
const fyl = (f: number) => `FY ${f}-${String((f + 1) % 100).padStart(2, '0')}`;
const fyMonths = (fy: number) => Array.from({ length: 12 }, (_, i) => addM(`${fy}-04`, i));
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const OPEN_EVENT = 'revenue-entry:open';

/** Two-step monthly entry: first entity (LLP), then the second (Sole Proprietorship). Opened by the + button. */
export default function RevenueEntry({ entities, bus, defaultMonth, fyOptions }: { entities: Ent[]; bus: Bu[]; defaultMonth: string; fyOptions: number[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(defaultMonth);
  const [pick, setPick] = useState(defaultMonth);
  const [step, setStep] = useState(0);
  const [vals, setVals] = useState<Vals>({});
  const [orig, setOrig] = useState<Vals>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [pickFy, setPickFy] = useState(fyOf(defaultMonth));
  const fys = Array.from(new Set([...fyOptions, fyOf(defaultMonth)])).sort();

  async function load(m: string) {
    setErr(''); setBusy(true);
    try {
      const { rows } = await api<{ rows: { entity_id: number; bu_id: number; invoices_raised: number | null; cash_received: number | null }[] }>(`/api/revenue?month=${m}`, undefined, 'GET');
      const v: Vals = {};
      for (const e of entities) for (const b of bus) v[`${e.id}|${b.id}`] = { inv: '', cash: '' };
      for (const r of rows) if (v[`${r.entity_id}|${r.bu_id}`]) v[`${r.entity_id}|${r.bu_id}`] = { inv: r.invoices_raised == null ? '' : String(r.invoices_raised), cash: r.cash_received == null ? '' : String(r.cash_received) };
      setVals(v); setOrig(JSON.parse(JSON.stringify(v))); setMonth(m); setPick(m); setPickFy(fyOf(m)); setStep(0);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  useEffect(() => {
    const h = () => { setOpen(true); load(month); };
    window.addEventListener(OPEN_EVENT, h);
    return () => window.removeEventListener(OPEN_EVENT, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);
  if (!open) return null;

  const ent = entities[step];
  const set = (b: number, f: 'inv' | 'cash', x: string) => setVals((v) => ({ ...v, [`${ent.id}|${b}`]: { ...v[`${ent.id}|${b}`], [f]: x.replace(/[₹,\s]/g, '') } }));
  const bad = (eid: number) => bus.map((b) => vals[`${eid}|${b.id}`]).flatMap((r) => [r?.inv, r?.cash]).find((x) => x && !(Number.isFinite(Number(x)) && Number(x) >= 0));
  const total = (f: 'inv' | 'cash') => { const xs = bus.map((b) => vals[`${ent.id}|${b.id}`]?.[f] ?? ''); return xs.some((x) => x !== '') ? inr0.format(xs.reduce((t, x) => t + (Number(x) || 0), 0)) : '—'; };

  function next() { const b = bad(ent.id); if (b) return setErr(`“${b}” is not a valid amount`); setErr(''); setStep(step + 1); }
  async function save() {
    for (const e of entities) { const b = bad(e.id); if (b) return setErr(`“${b}” is not a valid amount`); }
    setBusy(true); setErr('');
    try {
      const rows = Object.entries(vals).filter(([k, x]) => x.inv !== orig[k]?.inv || x.cash !== orig[k]?.cash).map(([k, x]) => {
        const [e, b] = k.split('|').map(Number);
        return { entity_id: e, bu_id: b, invoices_raised: x.inv === '' ? null : Number(x.inv), cash_received: x.cash === '' ? null : Number(x.cash) };
      });
      if (rows.length) await api('/api/revenue', { month, rows });
      setOpen(false); router.refresh();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return (
    <>
      <div className="rv-scrim" onClick={() => setOpen(false)} />
      <div className="rv-panel" role="dialog" aria-modal="true" aria-labelledby="rv-pt">
        <div className="rv-ph"><h2 id="rv-pt">Monthly entry · {ml(month)}</h2><button className="rv-x" type="button" aria-label="Close" onClick={() => setOpen(false)}>×</button></div>
        <div className="rv-pb">
          <div className="row" style={{ alignItems: 'flex-end', marginBottom: 14 }}>
            <div className="field"><label htmlFor="rv-efy">Financial year</label>
              <select id="rv-efy" value={pickFy} onChange={(e) => { const f = +e.target.value; setPickFy(f); setPick(fyMonths(f).includes(defaultMonth) ? defaultMonth : `${f}-04`); }}>{fys.map((f) => <option key={f} value={f}>{fyl(f)}</option>)}</select></div>
            <div className="field"><label htmlFor="rv-em">Month</label>
              <select id="rv-em" value={pick} onChange={(e) => setPick(e.target.value)}>{fyMonths(pickFy).map((m) => <option key={m} value={m}>{ml(m)}</option>)}</select></div>
            <button className="btn ghost" type="button" disabled={busy} onClick={() => load(pick)}>Apply</button>
          </div>
          <div className="rv-steps">{entities.map((e, i) => <span key={e.id} className={i === step ? 'on' : i < step ? 'done' : ''}><i>{i < step ? '✓' : i + 1}</i>{e.name}</span>)}</div>
          {err && <div className="notice err">{err}</div>}
          <div className="table-wrap"><table>
            <thead><tr><th>Business unit</th><th className="num">Billed amount</th><th className="num">Cash received</th></tr></thead>
            <tbody>{bus.map((b) => { const r = vals[`${ent.id}|${b.id}`] ?? { inv: '', cash: '' }, o = orig[`${ent.id}|${b.id}`] ?? { inv: '', cash: '' }; return (
              <tr key={b.id}><td style={{ fontWeight: 700, color: 'var(--navy)' }}>{b.name}</td>
                {(['inv', 'cash'] as const).map((f) => <td key={f} className="num"><input className={`amt ${r[f] !== o[f] ? 'dirty' : ''}`} inputMode="decimal" placeholder="—"
                  aria-label={`${ent.name} ${b.name} ${f === 'inv' ? 'billed amount' : 'cash received'}`} value={r[f]} onChange={(e) => set(b.id, f, e.target.value)} /></td>)}</tr>); })}
              <tr className="total"><td>Total</td><td className="num">{total('inv')}</td><td className="num">{total('cash')}</td></tr></tbody>
          </table></div>
        </div>
        <div className="rv-pf">
          <button className="btn ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
          <span style={{ flex: 1 }} />
          {step > 0 && <button className="btn ghost" type="button" onClick={() => { setErr(''); setStep(step - 1); }}>← {entities[step - 1].name}</button>}
          {step < entities.length - 1
            ? <button className="btn" type="button" onClick={next}>Next: {entities[step + 1].name} →</button>
            : <button className="btn" type="button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save month'}</button>}
        </div>
      </div>
    </>
  );
}
