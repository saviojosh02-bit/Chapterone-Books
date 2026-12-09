'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { api } from './useApi';
import { money, fmtDate } from '@/lib/format';
import { dedupeKey, guessCardType, guessColumns, guessHeaderRow, parseRows, type Cell, type ColumnMap, type ParsedRow } from '@/lib/importParse';

type Account = { id: number; name: string };
type Sheet = { name: string; rows: Cell[][]; fmt: string[][] };
type Status = 'ok' | 'skipped' | 'duplicate';

export default function ImportWizard({ kind, accounts }: { kind: 'bank' | 'card'; accounts: Account[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [accountId, setAccountId] = useState<number>(accounts[0]?.id ?? 0);
  const [filename, setFilename] = useState('');
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [preview, setPreview] = useState<(ParsedRow & { status: Status; include: boolean; txn_type?: string; repeat?: boolean })[]>([]);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState('');

  const sheet = sheets[sheetIdx];
  const header = useMemo(() => (sheet && map ? (sheet.rows[map.headerRow] ?? []).map((c, i) => `${String(c ?? '').trim() || `Column ${i + 1}`}`) : []), [sheet, map]);

  function reset() { setSheets([]); setMap(null); setStep(1); setPreview([]); setErr(''); setFilename(''); setDone(''); }

  async function onFile(file: File) {
    setErr(''); setDone('');
    try {
      const buf = await file.arrayBuffer();
      const isCsv = /\.(csv|txt)$/i.test(file.name);
      const wb = isCsv ? XLSX.read(new TextDecoder().decode(buf), { type: 'string', raw: true }) : XLSX.read(buf, { type: 'array' });
      const out: Sheet[] = wb.SheetNames.map((n) => {
        const ws = wb.Sheets[n];
        return {
          name: n,
          rows: XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: '', blankrows: true }),
          fmt: XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: '', blankrows: true }),
        };
      }).filter((s) => s.rows.length > 0);
      if (!out.length) throw new Error('No rows found in this file');
      setFilename(file.name); setSheets(out); pickSheet(out, 0); setStep(2);
    } catch (e) { setErr(`Couldn't read the file: ${(e as Error).message}`); }
  }
  function pickSheet(s: Sheet[], i: number) {
    setSheetIdx(i);
    const hr = guessHeaderRow(s[i].rows);
    setMap({ headerRow: hr, dateFmt: 'DMY', ...guessColumns(s[i].rows[hr] ?? [], kind) });
  }
  function setHeaderRow(hr: number) {
    if (!sheet) return;
    setMap({ headerRow: hr, dateFmt: map?.dateFmt ?? 'DMY', ...guessColumns(sheet.rows[hr] ?? [], kind) });
  }
  const upd = (p: Partial<ColumnMap>) => setMap((m) => (m ? { ...m, ...p } : m));

  async function buildPreview() {
    if (!sheet || !map) return;
    setErr(''); setBusy(true);
    try {
      const parsed = parseRows(sheet.rows, sheet.fmt, map, kind);
      if (!parsed.length) throw new Error('No data rows below the header row');
      const good = parsed.filter((r) => !r.skip);
      const keys = good.map((r) => dedupeKey({ txn_date: r.txn_date!, amount: r.amount!, description: r.description, reference: r.reference }));
      const { duplicates } = await api<{ duplicates: number[] }>('/api/imports/check', { kind, accountId, keys });
      const dupSet = new Set(duplicates.map((i) => keys[i] + '#' + i));
      const seen = new Map<string, number>();
      let gi = 0;
      setPreview(parsed.map((r) => {
        if (r.skip) return { ...r, status: 'skipped' as Status, include: false };
        const k = keys[gi]; const isDup = dupSet.has(k + '#' + gi); gi++;
        const c = (seen.get(k) ?? 0) + 1; seen.set(k, c);
        return { ...r, status: isDup ? 'duplicate' : 'ok', include: !isDup, repeat: c > 1,
          txn_type: kind === 'card' ? guessCardType(r.description, r.amount!) : undefined };
      }));
      setStep(3);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  const counts = useMemo(() => ({
    ok: preview.filter((r) => r.status === 'ok').length,
    skipped: preview.filter((r) => r.status === 'skipped').length,
    duplicate: preview.filter((r) => r.status === 'duplicate').length,
    include: preview.filter((r) => r.include).length,
    in: preview.filter((r) => r.include && (r.amount ?? 0) > 0).reduce((s, r) => s + r.amount!, 0),
    out: preview.filter((r) => r.include && (r.amount ?? 0) < 0).reduce((s, r) => s - r.amount!, 0),
  }), [preview]);

  async function commit() {
    setBusy(true); setErr('');
    try {
      const rows = preview.filter((r) => r.include).map((r) => ({
        source_row: r.source_row, txn_date: r.txn_date, orig_date: r.orig_date, description: r.description, reference: r.reference,
        orig_amount: r.orig_amount, amount: r.amount, txn_type: r.txn_type, raw: r.raw,
      }));
      const res = await api<{ imported: number }>('/api/imports/commit', {
        kind, accountId, filename: `${filename}${sheets.length > 1 ? ` [${sheet.name}]` : ''}`, columnMap: { ...map, header },
        rows, rowsTotal: preview.length, skipped: counts.skipped, duplicates: preview.filter((r) => r.status === 'duplicate' && !r.include).length,
      });
      reset(); setOpen(false); setDone(`Imported ${res.imported} transaction${res.imported === 1 ? '' : 's'}.`);
      router.refresh();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  const colSelect = (label: string, value: number | null, onChange: (v: number | null) => void, optional = false) => (
    <div className="field"><label>{label}{optional ? ' (optional)' : ''}</label>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
        {optional && <option value="">— none —</option>}
        {header.map((h, i) => <option key={i} value={i}>{String.fromCharCode(65 + (i % 26))}{i >= 26 ? Math.floor(i / 26) : ''} · {h}</option>)}
      </select></div>
  );

  if (!open) return (
    <div className="toolbar">
      {done && <span className="pill ok">{done}</span>}
      <button className="btn" onClick={() => { setOpen(true); reset(); }} disabled={!accounts.length} title={accounts.length ? '' : 'Add an account in Settings first'}>
        Import {kind === 'bank' ? 'bank' : 'card'} statement
      </button>
    </div>
  );

  const sample = sheet && map ? sheet.fmt.slice(map.headerRow + 1, map.headerRow + 6) : [];

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && !busy && setOpen(false)}>
      <div className="drawer" role="dialog" aria-label="Import statement">
        <button className="btn ghost sm close" onClick={() => setOpen(false)}>Close</button>
        <div className="eyebrow">Step {step} of 3</div>
        <h2 style={{ marginBottom: 14 }}>Import {kind === 'bank' ? 'bank' : 'credit card'} statement</h2>
        {err && <div className="notice err">{err}</div>}

        {step === 1 && (<>
          <div className="field"><label>{kind === 'bank' ? 'Bank account' : 'Card'}</label>
            <select value={accountId} onChange={(e) => setAccountId(Number(e.target.value))}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select></div>
          <div className="field mt"><label>Statement file (CSV, XLS or XLSX)</label>
            <input type="file" accept=".csv,.txt,.xls,.xlsx" aria-label="Statement file" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} /></div>
          <p className="muted small">The file is read in your browser. You’ll match the columns and review every row before anything is saved.</p>
        </>)}

        {step === 2 && map && sheet && (<>
          <p className="muted small" style={{ marginTop: 0 }}><strong>{filename}</strong> → {accounts.find((a) => a.id === accountId)?.name}</p>
          <div className="row">
            {sheets.length > 1 && <div className="field"><label>Sheet</label>
              <select value={sheetIdx} onChange={(e) => pickSheet(sheets, Number(e.target.value))}>{sheets.map((s, i) => <option key={i} value={i}>{s.name}</option>)}</select></div>}
            <div className="field"><label>Header row</label>
              <input type="number" min={1} max={sheet.rows.length} value={map.headerRow + 1} onChange={(e) => setHeaderRow(Math.max(0, Number(e.target.value) - 1))} style={{ width: 90 }} /></div>
            <div className="field"><label>Date format</label>
              <select value={map.dateFmt} onChange={(e) => upd({ dateFmt: e.target.value as ColumnMap['dateFmt'] })}>
                <option value="DMY">DD/MM/YYYY</option><option value="MDY">MM/DD/YYYY</option><option value="YMD">YYYY-MM-DD</option></select></div>
          </div>
          <h3 className="mt">Match columns</h3>
          <div className="grid g2 mt">
            {colSelect('Date', map.date, (v) => upd({ date: v ?? 0 }))}
            {colSelect('Description', map.description, (v) => upd({ description: v ?? 0 }))}
            {colSelect('Reference', map.reference, (v) => upd({ reference: v }), true)}
            <div className="field"><label>Amounts are in</label>
              <select value={map.mode} onChange={(e) => upd({ mode: e.target.value as ColumnMap['mode'] })}>
                <option value="split">Separate {kind === 'bank' ? 'withdrawal & deposit' : 'debit & credit'} columns</option>
                <option value="single">One amount column</option></select></div>
            {map.mode === 'split' ? (<>
              {colSelect(kind === 'bank' ? 'Withdrawals (money out)' : 'Debits (charges)', map.debit, (v) => upd({ debit: v }))}
              {colSelect(kind === 'bank' ? 'Deposits (money in)' : 'Credits (refunds & payments)', map.credit, (v) => upd({ credit: v }))}
            </>) : (<>
              {colSelect('Amount', map.amount, (v) => upd({ amount: v }))}
              {colSelect('Dr / Cr indicator', map.drcr, (v) => upd({ drcr: v }), true)}
              <div className="field"><label>Sign</label>
                <label style={{ fontWeight: 400, color: 'var(--ink)' }}><input type="checkbox" checked={map.invert} onChange={(e) => upd({ invert: e.target.checked })} />{' '}
                  {kind === 'bank' ? 'Withdrawals are positive numbers' : 'Charges are negative numbers'}</label></div>
            </>)}
          </div>
          <h3 className="mt">First rows</h3>
          <div className="table-wrap"><table className="small">
            <thead><tr>{header.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>{sample.map((r, i) => <tr key={i}>{header.map((_, j) => <td key={j} className="nowrap">{String(r[j] ?? '')}</td>)}</tr>)}</tbody>
          </table></div>
          <div className="toolbar mt">
            <button className="btn ghost" onClick={() => setStep(1)}>Back</button>
            <button className="btn" onClick={buildPreview} disabled={busy}>{busy ? 'Checking…' : 'Preview import'}</button>
          </div>
        </>)}

        {step === 3 && (<>
          <div className="grid g4">
            <div className="stat"><div className="label">Ready</div><div className="value">{counts.ok}</div></div>
            <div className="stat"><div className="label">Duplicates</div><div className="value">{counts.duplicate}</div><div className="sub">Already imported</div></div>
            <div className="stat"><div className="label">Skipped</div><div className="value">{counts.skipped}</div><div className="sub">No date / amount</div></div>
            <div className="stat accent"><div className="label">Will import</div><div className="value">{counts.include}</div></div>
          </div>
          <p className="small muted">Selected: {kind === 'bank' ? `deposits ${money(counts.in)} · withdrawals ${money(counts.out)}` : `charges ${money(counts.in)} · credits ${money(counts.out)}`}.
            Duplicates are unticked by default. Tick one to import it anyway. Rows marked “repeat” appear more than once in this file.</p>
          <div className="table-wrap" style={{ maxHeight: '48vh', overflowY: 'auto' }}>
            <table className="small">
              <thead><tr><th></th><th>Row</th><th>Status</th><th>Date</th><th>Original date</th><th>Description</th><th>Reference</th><th className="num">Amount</th>{kind === 'card' && <th>Type</th>}</tr></thead>
              <tbody>{preview.map((r, i) => (
                <tr key={i} style={{ opacity: r.include ? 1 : 0.6 }}>
                  <td><input type="checkbox" aria-label={`Include row ${r.source_row}`} disabled={r.status === 'skipped'} checked={r.include}
                    onChange={(e) => setPreview((p) => p.map((x, j) => (j === i ? { ...x, include: e.target.checked } : x)))} /></td>
                  <td className="muted">{r.source_row}</td>
                  <td>{r.status === 'ok' ? <span className="pill ok">New</span> : r.status === 'duplicate' ? <span className="pill warn">Duplicate</span> : <span className="pill grey" title={r.skip}>Skipped: {r.skip}</span>}
                    {r.repeat && <span className="pill sky" style={{ marginLeft: 4 }}>repeat</span>}</td>
                  <td className="nowrap">{r.txn_date ? fmtDate(r.txn_date) : '—'}</td>
                  <td className="muted nowrap">{r.orig_date}</td>
                  <td className="desc" title={r.description}>{r.description}</td>
                  <td className="muted">{r.reference}</td>
                  <td className={`num ${(r.amount ?? 0) > 0 ? (kind === 'bank' ? 'pos' : '') : (kind === 'bank' ? 'neg' : 'pos')}`}>{r.amount != null ? money(r.amount) : r.orig_amount || '—'}</td>
                  {kind === 'card' && <td>{r.status !== 'skipped' && (
                    <select value={r.txn_type} aria-label={`Type for row ${r.source_row}`} onChange={(e) => setPreview((p) => p.map((x, j) => (j === i ? { ...x, txn_type: e.target.value } : x)))}>
                      {(r.amount ?? 0) > 0 ? <option value="purchase">Purchase</option> : <><option value="refund">Refund</option><option value="payment">Payment</option></>}
                    </select>)}</td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="toolbar mt">
            <button className="btn ghost" onClick={() => setStep(2)}>Back to columns</button>
            <button className="btn" onClick={commit} disabled={busy || counts.include === 0}>{busy ? 'Saving…' : `Save ${counts.include} transaction${counts.include === 1 ? '' : 's'}`}</button>
          </div>
        </>)}
      </div>
    </div>
  );
}
