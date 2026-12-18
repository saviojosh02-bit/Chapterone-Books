'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { acctName, VCOL } from './labels';

export type Ent = { id: number; name: string; short_name: string };
export type Bu = { id: number; name: string };
export type Imp = { id: number; m: string; e: number; basis: 'accrual' | 'cash'; files: { name: string; rows: number; total: number }[]; total: number; split: Record<string, number>; deleted: boolean };
export const IMPORT_EVENT = 'revenue-import:open';
export type ImportOpen = { mode: 'new' } | { mode: 'replace' | 'split' | 'delete'; e: number; m: string };

type Parsed = { name: string; rows: number; total: number; from: string | null; to: string | null; basis: string | null };
type Item = { name: string; rows: number; total: number; file?: File; keep?: number }; // keep = index in the saved import
type Slot = Item[];

const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ml = (m: string) => `${MS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (xs: Item[]) => r2(xs.reduce((s, x) => s + x.total, 0));

async function postJson(url: string, body: unknown) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}

export default function RevenueImport({ entities, bus, imports, months, defaultMonth }: { entities: Ent[]; bus: Bu[]; imports: Imp[]; months: string[]; defaultMonth: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<ImportOpen | null>(null);
  const [step, setStep] = useState(1);
  const [eid, setEid] = useState(0);
  const [month, setMonth] = useState(defaultMonth);
  const [acc, setAcc] = useState<Slot>([]);
  const [cash, setCash] = useState<Slot>([]);
  const [replace, setReplace] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [fresh, setFresh] = useState<Record<string, { id: number; total: number; split: Record<string, number> }>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [warn, setWarn] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<'accrual' | 'cash'>('accrual');

  const live = (e: number, m: string, b: 'accrual' | 'cash') => imports.find((i) => i.e === e && i.m === m && i.basis === b && !i.deleted);
  const cur = (e: number, m: string, b: 'accrual' | 'cash') => { const f = fresh[`${e}|${m}|${b}`]; const l = live(e, m, b); return f ? { id: f.id, total: f.total, split: f.split } : l ? { id: l.id, total: l.total, split: l.split } : null; };

  useEffect(() => {
    const h = (ev: Event) => {
      const d = (ev as CustomEvent<ImportOpen>).detail ?? { mode: 'new' };
      setErr(''); setWarn(''); setOpen(d);
      if (d.mode === 'new') { setStep(1); setEid(0); setMonth(defaultMonth); setAcc([]); setCash([]); setReplace(false); }
      else {
        setEid(d.e); setMonth(d.m);
        if (d.mode === 'replace') {
          const mk = (b: 'accrual' | 'cash'): Slot => (live(d.e, d.m, b)?.files ?? []).map((f, i) => ({ ...f, keep: i }));
          setAcc(mk('accrual')); setCash(mk('cash')); setReplace(true); setStep(2);
        } else if (d.mode === 'split') {
          const v: Record<string, string> = {};
          for (const b of ['accrual', 'cash'] as const) { const c = cur(d.e, d.m, b); if (c) for (const u of bus) { const x = c.split[String(u.id)]; v[`${b}|${u.id}`] = x ? String(x) : ''; } }
          setVals(v);
        }
      }
    };
    window.addEventListener(IMPORT_EVENT, h);
    return () => window.removeEventListener(IMPORT_EVENT, h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imports, fresh, defaultMonth]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const ent = entities.find((e) => e.id === eid);
  const close = () => { setOpen(null); setErr(''); setWarn(''); };
  const slots = { accrual: [acc, setAcc] as const, cash: [cash, setCash] as const };

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    const b = target.current; const [list, setList] = slots[b];
    setErr(''); setWarn(''); setBusy(true);
    let next = [...list];
    for (const file of Array.from(files)) {
      try {
        const fd = new FormData(); fd.append('file', file);
        const r = await fetch('/api/revenue/parse', { method: 'POST', body: fd }); const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Could not read the file');
        const p = j as Parsed;
        if (p.basis && p.basis !== b) { setErr(`${file.name} is a ${p.basis} report. Add it under ${p.basis === 'cash' ? 'Cash' : 'Accrual'}.`); continue; }
        if (p.from && p.to && (p.from.slice(0, 7) !== month || p.to.slice(0, 7) !== month)) {
          if (!replace && next.length === 0 && acc.length + cash.length === 0 && p.from.slice(0, 7) === p.to.slice(0, 7) && months.includes(p.from.slice(0, 7))) setMonth(p.from.slice(0, 7));
          else { setErr(`${file.name} covers ${p.from} to ${p.to}, which is not ${ml(month)}.`); continue; }
        }
        if (next.some((x) => x.name === p.name && x.total === p.total)) { setErr(`${file.name} is already added.`); continue; }
        next = [...next, { name: p.name, rows: p.rows, total: p.total, file }];
      } catch (e) { setErr((e as Error).message); }
    }
    setList(next); setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  }
  const choose = (b: 'accrual' | 'cash') => { target.current = b; fileRef.current?.click(); };

  async function commit() {
    setBusy(true); setErr('');
    try {
      const made: typeof fresh = {};
      for (const b of ['accrual', 'cash'] as const) {
        const list = slots[b][0]; const before = live(eid, month, b);
        if (!list.length && !before) continue;
        if (!list.length && before) { await postJson(`/api/revenue/imports/${before.id}`, { action: 'delete' }); continue; }
        const fd = new FormData(); fd.append('entity_id', String(eid)); fd.append('month', month); fd.append('basis', b);
        fd.append('keep', JSON.stringify(list.filter((x) => x.keep != null).map((x) => x.keep)));
        for (const x of list) if (x.file) fd.append('files', x.file);
        const r = await fetch('/api/revenue/imports', { method: 'POST', body: fd }); const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Import failed');
        const same = before && Math.round(before.total * 100) === Math.round(j.total * 100);
        made[`${eid}|${month}|${b}`] = { id: j.id, total: j.total, split: same ? before!.split : {} };
      }
      setFresh((f) => ({ ...f, ...made }));
      const v: Record<string, string> = {};
      for (const b of ['accrual', 'cash'] as const) { const c = made[`${eid}|${month}|${b}`] ?? cur(eid, month, b); if (c) for (const u of bus) { const x = c.split[String(u.id)]; v[`${b}|${u.id}`] = x ? String(x) : ''; } }
      setVals(v); router.refresh();
      const tallied = (['accrual', 'cash'] as const).every((b) => { const c = made[`${eid}|${month}|${b}`] ?? cur(eid, month, b); return !c || r2(Object.values(c.split).reduce((s, x) => s + x, 0)) === c.total; });
      if (replace && tallied) close(); else setOpen({ mode: 'split', e: eid, m: month });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  const splitBases = open?.mode === 'split' ? (['accrual', 'cash'] as const).map((b) => ({ b, c: cur(open.e, open.m, b) })).filter((x) => x.c) as { b: 'accrual' | 'cash'; c: { id: number; total: number; split: Record<string, number> } }[] : [];
  const left = (b: 'accrual' | 'cash', total: number) => r2(total - bus.reduce((s, u) => s + (Number(vals[`${b}|${u.id}`]) || 0), 0));
  async function saveSplit() {
    const o = open; if (!o || o.mode !== 'split') return;
    for (const x of splitBases) if (left(x.b, x.c.total) !== 0) return setErr('Each split must add up to its total before you can save.');
    setBusy(true); setErr('');
    try {
      const made: typeof fresh = {};
      for (const x of splitBases) {
        const split: Record<string, number> = {}; for (const u of bus) split[String(u.id)] = Number(vals[`${x.b}|${u.id}`]) || 0;
        await postJson(`/api/revenue/imports/${x.c.id}`, { action: 'split', split });
        made[`${o.e}|${o.m}|${x.b}`] = { id: x.c.id, total: x.c.total, split };
      }
      setFresh((f) => ({ ...f, ...made })); router.refresh(); close();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function remove() {
    if (open?.mode !== 'delete') return;
    setBusy(true); setErr('');
    try {
      for (const b of ['accrual', 'cash'] as const) { const c = cur(open.e, open.m, b); if (c) await postJson(`/api/revenue/imports/${c.id}`, { action: 'delete' }); }
      setFresh((f) => { const n = { ...f }; for (const b of ['accrual', 'cash']) delete n[`${open.e}|${open.m}|${b}`]; return n; });
      router.refresh(); close();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  const dz = (b: 'accrual' | 'cash', title: string) => { const list = slots[b][0]; return (
    <div className={`ri-dz ${list.length ? 'ok' : ''}`}>
      <h3>{title}</h3>
      {list.map((x, i) => <div className="res" key={`${x.name}${i}`}><span>📄 {x.name}</span><span>Rows <b>{x.rows}</b></span><span>{inr.format(x.total)}</span>
        <button type="button" className="lk" onClick={() => slots[b][1](list.filter((_, j) => j !== i))}>Remove</button></div>)}
      {list.length > 1 && <div className="ri-tl ok"><span>{list.length} files · combined total</span><span>{inr.format(sum(list))}</span></div>}
      <div style={{ marginTop: 10 }}><button type="button" className="btn ghost" disabled={busy} onClick={() => choose(b)}>{busy && target.current === b ? 'Reading…' : list.length ? '＋ Add another file' : 'Choose file'}</button></div>
    </div>); };

  if (!open) return <input ref={fileRef} type="file" hidden />;
  return (
    <div className="ri-mo" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <input ref={fileRef} type="file" hidden multiple accept=".xls,.xlsx,.csv" onChange={(e) => pick(e.target.files)} />
      <div className={`ri-md ${open.mode === 'split' ? 'wide' : ''}`} role="dialog" aria-modal="true">
        {open.mode === 'new' && step === 1 && <>
          <Steps n={1} /><h2>Import Invoice</h2>
          <div className="ri-opts">{entities.map((e) => <button key={e.id} type="button" className={`ri-opt ${eid === e.id ? 'on' : ''}`} onClick={() => setEid(e.id)}><b>{acctName(e)}</b></button>)}</div>
          <div className="ri-mf"><span /><span><button type="button" className="btn ghost" onClick={close}>Cancel</button> <button type="button" className="btn" disabled={!eid} onClick={() => setStep(2)}>Next</button></span></div></>}
        {(open.mode === 'replace' || (open.mode === 'new' && step === 2)) && ent && <>
          {!replace && <Steps n={2} />}
          <h2>{acctName(ent)}</h2>
          {replace && <div className="ri-sub">{ml(month)} · add, remove or swap files. The total is re-read from what is left.</div>}
          {!replace && <label className="rv-sel on" style={{ display: 'inline-flex', marginBottom: 14 }}><span>Month</span>
            <select value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m} value={m}>{ml(m)}</option>)}</select></label>}
          {dz('accrual', 'Accrual')}{dz('cash', 'Cash')}
          {err && <div className="notice err">{err}</div>}
          <div className="ri-mf"><span /><span>
            {replace ? <button type="button" className="btn ghost" onClick={close}>Cancel</button> : <button type="button" className="btn ghost" onClick={() => setStep(1)}>Back</button>}{' '}
            <button type="button" className="btn" disabled={busy || (!acc.length && !cash.length && !(live(eid, month, 'accrual') || live(eid, month, 'cash')))} onClick={() => replace ? commit() : setStep(3)}>{replace ? (busy ? 'Saving…' : 'Save changes') : 'Review'}</button></span></div></>}
        {open.mode === 'new' && step === 3 && ent && <>
          <Steps n={3} /><h2>Review and import</h2>
          <div className="table-wrap"><table><thead><tr><th>Basis</th><th>Files</th><th className="num">Rows</th><th className="num">Total</th></tr></thead><tbody>
            {([['Accrual', acc], ['Cash', cash]] as const).filter(([, l]) => l.length).map(([t, l]) => <tr key={t}><td>{t}</td><td>{l.map((x) => x.name).join(', ')}</td><td className="num">{l.reduce((s, x) => s + x.rows, 0)}</td><td className="num">{inr.format(sum(l))}</td></tr>)}</tbody></table></div>
          <div className="muted small" style={{ marginTop: 8 }}>{acctName(ent)} · {ml(month)}</div>
          {(live(eid, month, 'accrual') || live(eid, month, 'cash')) && <div className="notice err" style={{ marginTop: 10 }}>This month already has an import for this account. Importing replaces it. Use Replace files in Manage to keep existing files.</div>}
          {err && <div className="notice err">{err}</div>}
          <div className="ri-mf"><span /><span><button type="button" className="btn ghost" onClick={() => setStep(2)}>Back</button> <button type="button" className="btn" disabled={busy} onClick={commit}>{busy ? 'Importing…' : 'Import and split'}</button></span></div></>}
        {open.mode === 'split' && <>
          <div className="ri-sph"><h2>Vertical split</h2><span className="ri-chip">{acctName(entities.find((e) => e.id === open.e)!)} · {ml(open.m)}</span></div>
          {splitBases.length === 0 && <div className="muted">Nothing imported for this month yet.</div>}
          <div className={`ri-spg ${splitBases.length > 1 ? 'two' : ''}`}>
            {splitBases.map(({ b, c }) => { const d = left(b, c.total); const done = bus.reduce((s, u) => s + (Number(vals[`${b}|${u.id}`]) || 0), 0); return (
              <div className="ri-spc" key={b}>
                <div className="ri-spt"><span>{b === 'accrual' ? 'Accrual' : 'Cash'}</span><b>{inr.format(c.total)}</b></div>
                {bus.map((u) => <label className="ri-spr" key={u.id}><span><i className="rv2-vdot" style={{ background: VCOL[u.name] ?? '#5B6478' }} />{u.name}</span>
                  <div className="ri-spi"><em>₹</em><input inputMode="decimal" placeholder="0" value={vals[`${b}|${u.id}`] ?? ''} onChange={(e) => setVals((v) => ({ ...v, [`${b}|${u.id}`]: e.target.value.replace(/[^0-9.]/g, '') }))} /></div></label>)}
                <div className="ri-bar"><i style={{ width: `${Math.max(0, Math.min(100, (done / (c.total || 1)) * 100))}%` }} /></div>
                <div className={`ri-tl ${d === 0 ? 'ok' : 'bad'}`}>{d === 0 ? <><span>Fully split</span><span>✓</span></> : <><span>{d > 0 ? 'Left to split' : 'Over by'}</span><span>{inr.format(Math.abs(d))}</span></>}</div>
              </div>); })}
          </div>
          {err && <div className="notice err" style={{ marginTop: 10 }}>{err}</div>}
          <div className="ri-mf"><span /><span><button type="button" className="btn ghost" onClick={close}>{open.mode === 'split' && splitBases.some((x) => Object.keys(x.c.split).length === 0) ? 'Later' : 'Cancel'}</button> <button type="button" className="btn" disabled={busy || !splitBases.length} onClick={saveSplit}>{busy ? 'Saving…' : 'Save split'}</button></span></div></>}
        {open.mode === 'delete' && <>
          <h2>Delete {ml(open.m)} · {acctName(entities.find((e) => e.id === open.e)!)}?</h2>
          <div className="ri-sub">This removes the month from all Revenue totals, charts and tables.</div>
          <div className="table-wrap"><table><tbody>{(['accrual', 'cash'] as const).map((b) => { const c = cur(open.e, open.m, b); return c ? <tr key={b}><td>{b === 'accrual' ? 'Accrual' : 'Cash'}</td><td className="num">{inr.format(c.total)}</td></tr> : null; })}</tbody></table></div>
          <div className="muted small" style={{ marginTop: 10 }}>The files and split are kept under Recently deleted so an admin can restore them. The change is recorded with your name and the time.</div>
          {err && <div className="notice err">{err}</div>}
          <div className="ri-mf"><span /><span><button type="button" className="btn ghost" onClick={close}>Keep it</button> <button type="button" className="btn danger" disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Delete month'}</button></span></div></>}
      </div>
    </div>
  );
}
function Steps({ n }: { n: number }) { return <div className="ri-stp">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</div>; }
