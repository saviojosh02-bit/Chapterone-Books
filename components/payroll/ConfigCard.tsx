'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PAY_BASES } from '@/lib/payentry';

type C = { structure: string; basis: string; base: number | null; fixed_gross: number | null; eff: string };
/** One employee's payroll configuration (current pay agreement). Admin only. The rule, gross, net and cost shown beside it come from the rule master. */
export default function ConfigCard({ sid, conf, rolePolicy, policies, summary }: { sid: string; conf: C | null; rolePolicy: string; policies: string[]; summary: { rule: string; policy: string; gross: number | null; net: number | null; ctc: number | null; flags: string[]; items: [string, string][] } }) {
  const r = useRouter();
  const [c, setC] = useState<C>(conf ?? { structure: '', basis: '', base: null, fixed_gross: null, eff: new Date().toISOString().slice(0, 8) + '01' });
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const hand = summary.policy.includes('Handbook') || /ctc/i.test(summary.policy), fixed = /fixed/i.test(summary.policy);
  async function save() {
    setBusy(true); setMsg('');
    const res = await fetch('/api/payroll/config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sid, ...c }) });
    setBusy(false);
    if (!res.ok) { setMsg((await res.json().catch(() => ({}))).error ?? 'Could not save'); return; }
    setMsg('Saved'); r.refresh();
  }
  const inr = (n: number | null) => (n == null ? '–' : '₹' + Math.round(n).toLocaleString('en-IN'));
  return (
    <div className="card ppl-box" style={{ marginBottom: 16 }}>
      <h3>Payroll configuration <span className="small muted">· pay agreement</span></h3>
      <div className="pc-cfg">
        <label>Pay policy<select value={c.structure} onChange={(e) => setC({ ...c, structure: e.target.value })}><option value="">Follow role{rolePolicy ? ` (${rolePolicy})` : ''}</option>{policies.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Pay basis<select value={c.basis} onChange={(e) => setC({ ...c, basis: e.target.value })}><option value="" />{PAY_BASES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>{hand ? 'Base pay (₹ / month)' : 'Base pay / rate (₹)'}<input inputMode="decimal" value={c.base ?? ''} onChange={(e) => setC({ ...c, base: e.target.value === '' ? null : Number(e.target.value.replace(/[^0-9.]/g, '')) })} /></label>
        <label>Fixed monthly gross (₹)<input inputMode="decimal" disabled={!fixed} value={c.fixed_gross ?? ''} onChange={(e) => setC({ ...c, fixed_gross: e.target.value === '' ? null : Number(e.target.value.replace(/[^0-9.]/g, '')) })} /></label>
        <label>Agreement starts<input type="date" value={c.eff} onChange={(e) => setC({ ...c, eff: e.target.value })} /></label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}><button className="btn" disabled={busy} onClick={save}>Save agreement</button>{msg && <span className="small">{msg}</span>}</div>
      </div>
      <dl className="ppl-dl" style={{ marginTop: 14 }}>
        <div><dt>Pay policy</dt><dd>{summary.policy || '–'}{c.structure ? ' (own)' : ' (from role)'}</dd></div>
        <div><dt>Rule applied</dt><dd>{summary.rule || '–'}</dd></div>
        <div><dt>Monthly gross</dt><dd>{inr(summary.gross)}</dd></div>
        <div><dt>Monthly net</dt><dd>{inr(summary.net)}</dd></div>
        <div><dt>Employer cost / CTC</dt><dd>{inr(summary.ctc)}</dd></div>
        {summary.items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {summary.flags.length > 0 && <p className="small" style={{ color: 'var(--bad)', marginBottom: 0 }}>Needs review: {summary.flags.join(' · ')}</p>}
      <p className="small muted" style={{ marginBottom: 0 }}>The pay policy follows the role unless you pick a different one for this person. Percentages, PF, professional tax and retention come from the rule for this role (Payroll rules). Changes are recorded in the audit trail with the date they start.</p>
    </div>
  );
}
