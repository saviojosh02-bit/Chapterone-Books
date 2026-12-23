import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import ChurnFilters from '@/components/ins/ChurnFilters';
import { monthLabel, VERTICALS, VCOLOR } from '@/lib/insights';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Internal report · Insights · Chapterone Academy' };
const rs = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const QM: Record<number, number[]> = { 1: [4, 5, 6], 2: [7, 8, 9], 3: [10, 11, 12], 4: [1, 2, 3] };
const ALL_M = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
type Snap = { cas_id: string; name: string; country: string | null; inr: number; status: string; verticals?: Record<string, string>; vinr?: Record<string, number> };
/** A vertical's share of one frozen invoice: the saved share, or (for months closed before shares were saved) the invoice split equally over its active verticals. */
const share = (sn: Snap, vt: string) => {
  if (sn.vinr && sn.vinr[vt] != null) return Number(sn.vinr[vt]) || 0;
  const k = VERTICALS.filter((x) => sn.verticals?.[x] === 'Active').length;
  return k ? (Number(sn.inr) || 0) / k : 0;
};
type Row = { mk: string; sent: boolean; note: string; snap: Snap };

export default async function Report({ searchParams }: { searchParams: Promise<{ fy?: string; q?: string; m?: string; v?: string }> }) {
  await requireUser();
  const sp0 = await searchParams;
  // Older links carry ?m=YYYY-MM: turn that into the financial year and month.
  const legacy = /^\d{4}-\d{2}$/.test(sp0.m ?? '') ? { fy: String(Number(sp0.m!.slice(5)) >= 4 ? Number(sp0.m!.slice(0, 4)) : Number(sp0.m!.slice(0, 4)) - 1), m: String(Number(sp0.m!.slice(5))) } : {};
  const sp = { ...sp0, ...legacy };
  const closed = await sql<{ mk: string }[]>`SELECT to_char(month,'YYYY-MM') mk FROM ins_months WHERE status = 'closed' ORDER BY month DESC`;
  const latest = closed[0]?.mk;
  // Opened fresh it shows the latest closed month; any filter chosen is kept, and "All months" stays all.
  const fresh = !sp.fy && !sp.q && !sp.m && !sp.v && !!latest;
  const lm = latest ? Number(latest.slice(5)) : 4, ly = latest ? Number(latest.slice(0, 4)) : new Date().getUTCFullYear();
  const fy = fresh ? (lm >= 4 ? ly : ly - 1) : Number(sp.fy) || (lm >= 4 ? ly : ly - 1);
  const q = QM[Number(sp.q)] ? String(Number(sp.q)) : '';
  const pool = q ? QM[Number(q)] : ALL_M;
  const m = fresh ? String(lm) : pool.includes(Number(sp.m)) ? String(Number(sp.m)) : '';
  const v = (VERTICALS as readonly string[]).includes(sp.v ?? '') ? (sp.v as string) : '';
  const fm = (mo: number) => (mo >= 4 ? `${fy}-${String(mo).padStart(2, '0')}` : `${fy + 1}-${String(mo).padStart(2, '0')}`);
  const keys = (m ? [Number(m)] : pool).map(fm).filter((k) => closed.some((c) => c.mk === k)).sort();

  const rows = keys.length ? await sql<Row[]>`SELECT to_char(month,'YYYY-MM') mk, sent, note, snap FROM ins_invoices WHERE snap IS NOT NULL AND to_char(month,'YYYY-MM') = ANY(${keys}) ORDER BY month, snap->>'cas_id'` : [];
  const hist = keys.length ? await sql<{ mk: string; joined: number; churned: number; active: number | null }[]>`SELECT to_char(month,'YYYY-MM') mk, joined, churned, active FROM ins_history WHERE to_char(month,'YYYY-MM') = ANY(${keys})` : [];
  const hm = new Map(hist.map((h) => [h.mk, h]));

  const inV = (r: Row) => !v || r.snap.verticals?.[v] === 'Active';
  const amt = (r: Row) => (v ? share(r.snap, v) : Number(r.snap.inr) || 0);
  const sel = rows.filter(inV);
  const sumOf = (a: Row[]) => a.reduce((s, r) => s + amt(r), 0);
  const isNew = (r: Row) => r.snap.status === 'New Admission';
  const ex = sel.filter((r) => !isNew(r)), nw = sel.filter(isNew);
  const part = (a: Row[]) => { const s = a.filter((r) => r.sent), p = a.filter((r) => !r.sent); return { n: a.length, s: s.length, p: p.length, sv: sumOf(s), pv: sumOf(p), tv: sumOf(a) }; };
  const E = part(ex), N = part(nw), T = part(sel);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

  const vRows = (v ? [v] : [...VERTICALS]).map((vt) => {
    const a = rows.filter((r) => r.snap.verticals?.[vt] === 'Active'), val = (r: Row) => share(r.snap, vt);
    const s = a.filter((r) => r.sent), p = a.filter((r) => !r.sent);
    return { vt, n: a.length, act: a.filter((r) => !isNew(r)).length, nw: a.filter(isNew).length, s: s.length, p: p.length, sv: s.reduce((x, r) => x + val(r), 0), pv: p.reduce((x, r) => x + val(r), 0) };
  });
  const mRows = keys.map((k) => {
    const a = sel.filter((r) => r.mk === k), pa = part(a), h = hm.get(k);
    return { k, n: a.length, act: a.filter((r) => !isNew(r)).length, nw: a.filter(isNew).length, s: pa.s, p: pa.p, sv: pa.sv, pv: pa.pv, joined: h?.joined ?? null, churned: h?.churned ?? null };
  });
  const pending = sel.filter((r) => !r.sent).sort((a, b) => (a.mk === b.mk ? amt(b) - amt(a) : a.mk < b.mk ? 1 : -1));
  const rmap = new Map<string, { n: number; v: number }>();
  const rname = new Map<string, string>();
  for (const r of pending) { const t = r.note.trim() || 'No reason yet', lk = t.toLowerCase(); const k = rname.get(lk) ?? (rname.set(lk, t), t); const a = rmap.get(k) ?? { n: 0, v: 0 }; a.n += 1; a.v += amt(r); rmap.set(k, a); }
  const reasons = [...rmap.entries()].sort((a, b) => b[1].n - a[1].n);
  const jn = mRows.reduce((x, r) => x + (r.joined ?? 0), 0), ch = mRows.reduce((x, r) => x + (r.churned ?? 0), 0);
  const vNames = (r: Row) => VERTICALS.filter((x) => r.snap.verticals?.[x] === 'Active').join(', ') || '—';

  const fys: [number, string][] = [2022, 2023, 2024, 2025, 2026, 2027].map((y) => [y, `FY ${y}-${String(y + 1).slice(2)}`]);
  const qs: [string, string][] = [['', 'All quarters'], ['1', 'Q1 · Apr–Jun'], ['2', 'Q2 · Jul–Sep'], ['3', 'Q3 · Oct–Dec'], ['4', 'Q4 · Jan–Mar']];
  const mlist: [string, string][] = [['', 'All months'], ...pool.map((x) => [String(x), MN[x - 1]] as [string, string])];
  const vlist: [string, string][] = [['', 'All verticals'], ...VERTICALS.map((x) => [x, x] as [string, string])];
  const period = keys.length === 1 ? monthLabel(`${keys[0]}-01`) : keys.length ? `${keys.length} closed months` : 'No closed month';
  const multi = keys.length > 1;
  // Every figure opens the month register (or the combined register for several months) with the filters already applied.
  const reg = (x: Record<string, string> = {}, only?: string) => {
    const ks = only ? [only] : keys, p = new URLSearchParams();
    if (ks.length > 1) { p.set('from', ks[0]); p.set('to', ks[ks.length - 1]); }
    if (v && !x.vertical) p.set('vertical', v);
    for (const [a, b] of Object.entries(x)) p.set(a, b);
    const qs = p.toString();
    return `/insights/revenue/register/${ks.length > 1 ? 'multi' : ks[0]}${qs ? '?' + qs : ''}`;
  };
  const lastDay = (mk: string) => `${mk}-${String(new Date(Date.UTC(+mk.slice(0, 4), +mk.slice(5), 0)).getUTCDate()).padStart(2, '0')}`;
  const cust = (kind: 'join' | 'left') => keys.length ? `/insights/revenue/customers/all?status=All&${kind === 'join' ? 'joinFrom' : 'leftFrom'}=${keys[0]}-01&${kind === 'join' ? 'joinTo' : 'leftTo'}=${lastDay(keys[keys.length - 1])}${v ? '&vertical=' + v : ''}` : '#';
  const A = ({ href, children, cls }: { href: string; children: React.ReactNode; cls?: string }) => <Link href={href} className={cls ?? 'rp-a'}>{children}</Link>;
  const Dial = ({ p, size = 96 }: { p: number; size?: number }) => { const r = 40, c = 2 * Math.PI * r; return <svg width={size} height={size} viewBox="0 0 100 100" className="rp-dial"><circle cx="50" cy="50" r={r} fill="none" stroke="#E4ECFF" strokeWidth="11" /><circle cx="50" cy="50" r={r} fill="none" stroke="#2A5BD6" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(Math.min(100, p) / 100) * c} ${c}`} transform="rotate(-90 50 50)" /><text x="50" y="56" textAnchor="middle" fontSize="22" fontWeight="700" fill="#10224F">{p}%</text></svg>; };
  const Panel = ({ title, d, type, children }: { title: string; d: { n: number; s: number; p: number; sv: number; pv: number; tv: number }; type: string; children?: React.ReactNode }) => (
    <div className="rp-panel"><h3>{title}</h3>
      <div className="rp-pt"><Dial p={pct(d.s, d.n)} /><div><A href={reg({ type })} cls="rp-big">{num(d.n)}</A><small>students · {rs(d.tv)}</small></div></div>
      <div className="rp-row"><span>Invoice sent</span><b><A href={reg({ type, sent: 'sent' })}>{num(d.s)}</A> · {rs(d.sv)}</b></div>
      <div className="rp-row"><span>Invoice pending</span><b><A href={reg({ type, sent: 'not' })}>{num(d.p)}</A> · {rs(d.pv)}</b></div>{children}
    </div>
  );

  return (
    <InsightsShell title="Internal Report" actions={<ChurnFilters base="/insights/revenue/report" fy={fy} q={q} m={m} v={v} fys={fys} qs={qs} ms={mlist} vs={vlist} />}>
      <div style={{ margin: '0 0 12px' }}><Link className="ix-pill" href="/insights/revenue/register">← Monthly Register</Link></div>
      {!keys.length ? <div className="uk-card muted">No closed month in this period.</div> : <>
        <div className="rp-hero">
          <div className="rp-hl"><small>Invoicing · closed</small><h2>{period}{v ? ` · ${v}` : ''}</h2><Dial p={pct(T.s, T.n)} size={110} /><span>invoices sent</span></div>
          <div className="rp-kp">
            <A href={reg({ type: 'Active' })} cls="rp-k"><small>Students active</small><b>{num(E.n)}</b></A>
            <A href={reg({ type: 'New admission' })} cls="rp-k"><small>New admissions</small><b>{num(N.n)}</b></A>
            <A href={reg({ sent: 'sent' })} cls="rp-k"><small>Invoices sent</small><b>{num(T.s)}</b><em>{rs(T.sv)}</em></A>
            <A href={reg({ sent: 'not' })} cls="rp-k"><small>Not sent</small><b>{num(T.p)}</b><em>{rs(T.pv)}</em></A>
            <A href={cust('join')} cls="rp-k"><small>Joining</small><b>{jn}</b></A>
            <A href={cust('left')} cls="rp-k"><small>Churn</small><b>{ch}</b></A>
          </div>
        </div>

        <div className="rp-panels">
          <div className="rp-panel"><h3>Customer overview{multi ? ' (student-months)' : ''}</h3>
            <div className="rp-pt"><div><A href={reg()} cls="rp-big">{num(T.n)}</A><small>total students</small></div></div>
            <div className="rp-split"><i style={{ flex: E.n || 1, background: '#2A5BD6' }} /><i style={{ flex: N.n || 0.0001, background: '#8FB2F5' }} /></div>
            <div className="rp-row"><span><i className="ix-dot" style={{ background: '#2A5BD6' }} />Existing active</span><b><A href={reg({ type: 'Active' })}>{num(E.n)}</A> · {rs(E.tv)}</b></div>
            <div className="rp-row"><span><i className="ix-dot" style={{ background: '#8FB2F5' }} />New admissions</span><b><A href={reg({ type: 'New admission' })}>{num(N.n)}</A> · {rs(N.tv)}</b></div>
            <div className="rp-row"><span>Total invoice base</span><b>{rs(T.tv)}</b></div>
          </div>
          <Panel title="Existing active invoicing" d={E} type="Active" />
          <Panel title="New admission invoicing" d={N} type="New admission" />
        </div>

        <h2 className="rp-h">Vertical-wise</h2>
        <div className="rp-vs">{vRows.map((r) => <div key={r.vt} className="rp-v"><div className="rp-vh"><span><i className="ix-dot" style={{ background: VCOLOR[r.vt] }} />{r.vt}</span><b>{pct(r.s, r.n)}%</b></div>
          <div className="rp-bar"><i style={{ width: `${pct(r.s, r.n)}%` }} /></div>
          <div className="rp-row"><span>Students</span><b><A href={reg({ vertical: r.vt })}>{num(r.n)}</A> <small>({num(r.act)} active · {num(r.nw)} new)</small></b></div>
          <div className="rp-row"><span>Sent</span><b><A href={reg({ vertical: r.vt, sent: 'sent' })}>{num(r.s)}</A> · {rs(r.sv)}</b></div>
          <div className="rp-row"><span>Pending</span><b><A href={reg({ vertical: r.vt, sent: 'not' })}>{num(r.p)}</A> · {rs(r.pv)}</b></div></div>)}</div>

        <h2 className="rp-h">Month-wise</h2>
        <div className="uk-card"><div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Month</th><th className="num">Students</th><th className="num">Active</th><th className="num">New admissions</th><th className="num">Sent</th><th className="num">Not sent</th><th className="num">Sent (INR)</th><th className="num">Pending (INR)</th><th className="num">Joining</th><th className="num">Churn</th></tr></thead>
          <tbody>{[...mRows].reverse().map((r) => <tr key={r.k}><td><A href={reg({}, r.k)}><b>{monthLabel(`${r.k}-01`)}</b></A></td><td className="num"><A href={reg({}, r.k)}>{num(r.n)}</A></td><td className="num"><A href={reg({ type: 'Active' }, r.k)}>{num(r.act)}</A></td><td className="num"><A href={reg({ type: 'New admission' }, r.k)}>{num(r.nw)}</A></td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}><A href={reg({ sent: 'sent' }, r.k)}>{num(r.s)}</A></td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}><A href={reg({ sent: 'not' }, r.k)}>{num(r.p)}</A></td><td className="num">{num(r.sv)}</td><td className="num">{num(r.pv)}</td><td className="num">{r.joined ?? '—'}</td><td className="num">{r.churned ?? '—'}</td></tr>)}</tbody></table></div>
          {v && <p className="muted" style={{ fontSize: 12 }}>With a vertical selected, amounts are that vertical's share. Joining and churn are for the whole school.</p>}</div>

        <h2 className="rp-h">Not sent, by reason</h2>
        <div className="uk-card"><div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Reason</th><th className="num">Students</th><th className="num">Value (INR)</th><th style={{ width: '34%' }}>Share of not sent</th></tr></thead>
          <tbody>{reasons.map(([k, a]) => { const sh = pct(a.n, pending.length); return <tr key={k}><td>{k === 'No reason yet' ? <span className="muted">{k}</span> : <span className="uk-tag">{k}</span>}</td><td className="num"><A href={reg({ sent: 'not', reason: k === 'No reason yet' ? '__none' : k })}><b>{num(a.n)}</b></A></td><td className="num">{num(a.v)}</td><td><div className="rp-sh"><div className="rp-bar" style={{ margin: 0, flex: 1 }}><i style={{ width: `${sh}%` }} /></div><b>{sh}%</b></div></td></tr>; })}
            {reasons.length > 0 && <tr className="cj-tot"><td>Total not sent</td><td className="num"><A href={reg({ sent: 'not' })}>{num(pending.length)}</A></td><td className="num">{num(reasons.reduce((x, [, a]) => x + a.v, 0))}</td><td /></tr>}
            {!reasons.length && <tr><td colSpan={4} className="muted" style={{ padding: 16 }}>Nothing was left unsent.</td></tr>}</tbody></table></div></div>

        <h2 className="rp-h"><A href={reg({ sent: 'not' })} cls="rp-a">Pending invoices · {num(pending.length)}</A></h2>
        <div className="uk-card"><div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Month</th><th>CAS ID</th><th>Student</th><th>Type</th><th>Country</th><th>Vertical</th><th className="num">Invoice (INR)</th><th>Reason</th></tr></thead>
            <tbody>{pending.slice(0, 300).map((r) => <tr key={r.mk + r.snap.cas_id}><td><A href={reg({ sent: 'not' }, r.mk)}>{monthLabel(`${r.mk}-01`).slice(0, 3)} {r.mk.slice(2, 4)}</A></td><td><A href={reg({ q: r.snap.cas_id }, r.mk)}><b>{r.snap.cas_id}</b></A></td><td>{r.snap.name}</td><td>{isNew(r) ? 'New admission' : 'Active'}</td><td>{r.snap.country ?? '—'}</td><td>{vNames(r)}</td><td className="num">{num(amt(r))}</td><td>{r.note.trim() ? <span className="uk-tag">{r.note}</span> : <span className="muted">No reason yet</span>}</td></tr>)}
              {!pending.length && <tr><td colSpan={8} className="muted" style={{ padding: 16 }}>Every invoice in this period was sent.</td></tr>}</tbody></table></div>
          {pending.length > 300 && <p className="muted" style={{ fontSize: 12 }}>Showing 300 of {num(pending.length)}. Open the register above to see all of them.</p>}</div>
      </>}
    </InsightsShell>
  );
}
