import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import InsightsShell from '@/components/InsightsShell';
import ChurnFilters from '@/components/ins/ChurnFilters';
import { Stat } from '@/components/ins/ui';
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
  const u = await requireUser();
  if (u.role !== 'admin') redirect('/insights/revenue');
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
  const Sec = ({ t }: { t: string }) => <div className="rv-kgl" style={{ margin: '16px 0 12px' }}>{t}</div>;

  return (
    <InsightsShell title="Internal report" sub="The detailed register of a closed month: who was invoiced, who was not, by vertical and period. Admin only." actions={<ChurnFilters base="/insights/revenue/report" fy={fy} q={q} m={m} v={v} fys={fys} qs={qs} ms={mlist} vs={vlist} />}>
      <div style={{ margin: '0 0 12px' }}><Link className="ix-pill" href="/insights/revenue/register">← Monthly register</Link></div>
      {!keys.length ? <div className="uk-card muted">No closed month in this period.</div> : <>
        <div className="uk-card" style={{ marginTop: 4 }}><h2 style={{ marginBottom: 8 }}>Quick view · {period}{v ? ` · ${v}` : ''}</h2>
          <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(6,minmax(0,1fr))', marginTop: 0 }}>
            <Stat icon="users" color="b" label="Students active" value={num(E.n)} />
            <Stat icon="plus" color="g" label="New admissions" value={num(N.n)} />
            <Stat icon="check" color="g" label="Invoices sent" value={num(T.s)} foot={rs(T.sv)} />
            <Stat icon="clock" color="o" label="Not sent" value={num(T.p)} foot={rs(T.pv)} />
            <Stat icon="plus" color="g" label="Joining" value={String(jn)} />
            <Stat icon="users" color="o" label="Churn" value={String(ch)} />
          </div></div>
        <Sec t={`Customer overview · ${period}${v ? ' · ' + v : ''}${multi ? ' (student-months, summed)' : ''}`} />
        <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 0 }}>
          <Stat icon="users" color="b" label="Existing active students" value={num(E.n)} />
          <Stat icon="plus" color="g" label="New admissions" value={num(N.n)} />
          <Stat icon="users" color="p" label="Total students" value={num(T.n)} />
          <Stat icon="dollar" color="b" label="Existing active MRR" value={rs(E.tv)} />
          <Stat icon="dollar" color="g" label="New admission MRR" value={rs(N.tv)} />
          <Stat icon="dollar" color="p" label="Total invoice base" value={rs(T.tv)} />
        </div>
        <Sec t="Existing active invoicing" />
        <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))', marginTop: 0 }}>
          <Stat icon="check" color="g" label="Invoice sent" value={num(E.s)} foot={`${pct(E.s, E.n)}% of ${num(E.n)}`} />
          <Stat icon="clock" color="o" label="Invoice pending" value={num(E.p)} />
          <Stat icon="dollar" color="g" label="Invoice sent value" value={rs(E.sv)} />
          <Stat icon="dollar" color="o" label="Invoice pending value" value={rs(E.pv)} />
        </div>
        <Sec t="New admission invoicing" />
        <div className="uk-stats" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))', marginTop: 0 }}>
          <Stat icon="check" color="g" label="Invoice sent" value={num(N.s)} foot={`${pct(N.s, N.n)}% of ${num(N.n)}`} />
          <Stat icon="clock" color="o" label="Invoice pending" value={num(N.p)} />
          <Stat icon="dollar" color="g" label="Invoice sent value" value={rs(N.sv)} />
          <Stat icon="dollar" color="o" label="Invoice pending value" value={rs(N.pv)} />
        </div>

        <div className="uk-card" style={{ marginTop: 16 }}><h2>Vertical-wise invoice progress</h2>
          <p className="muted">A student in more than one vertical appears in each, with that vertical's share of the invoice. For months closed before shares were saved (August to November), the invoice is split equally between the student's verticals.</p>
          <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Vertical</th><th className="num">Students</th><th className="num">Active</th><th className="num">New admissions</th><th className="num">Sent</th><th className="num">Pending</th><th className="num">Sent (INR)</th><th className="num">Pending (INR)</th><th className="num">Sent %</th></tr></thead>
            <tbody>{vRows.map((r) => <tr key={r.vt}><td><i className="ix-dot" style={{ background: VCOLOR[r.vt] }} /> {r.vt}</td><td className="num">{num(r.n)}</td><td className="num">{num(r.act)}</td><td className="num">{num(r.nw)}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{num(r.s)}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{num(r.p)}</td><td className="num">{num(r.sv)}</td><td className="num">{num(r.pv)}</td><td className="num">{pct(r.s, r.n)}%</td></tr>)}</tbody></table></div></div>

        <div className="uk-card" style={{ marginTop: 14 }}><h2>Month-wise</h2>
          <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Month</th><th className="num">Students</th><th className="num">Active</th><th className="num">New admissions</th><th className="num">Sent</th><th className="num">Not sent</th><th className="num">Sent (INR)</th><th className="num">Pending (INR)</th><th className="num">Joining</th><th className="num">Churn</th></tr></thead>
            <tbody>{[...mRows].reverse().map((r) => <tr key={r.k}><td><Link href={`/insights/revenue/report?fy=${fy}&m=${Number(r.k.slice(5))}`} style={{ color: '#10224F', fontWeight: 700, textDecoration: 'none' }}>{monthLabel(`${r.k}-01`)}</Link></td><td className="num">{num(r.n)}</td><td className="num">{num(r.act)}</td><td className="num">{num(r.nw)}</td><td className="num" style={{ color: '#12875A', fontWeight: 700 }}>{num(r.s)}</td><td className="num" style={{ color: '#C47A00', fontWeight: 700 }}>{num(r.p)}</td><td className="num">{num(r.sv)}</td><td className="num">{num(r.pv)}</td><td className="num">{r.joined ?? '—'}</td><td className="num">{r.churned ?? '—'}</td></tr>)}</tbody></table></div>
          {v && <p className="muted" style={{ fontSize: 12 }}>With a vertical selected, amounts are that vertical's share. Joining and churn are for the whole school.</p>}</div>

        <div className="uk-card" style={{ marginTop: 14 }}><h2>Not sent, by reason</h2>
          <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Reason</th><th className="num">Students</th><th className="num">Value (INR)</th></tr></thead>
            <tbody>{reasons.map(([k, a]) => <tr key={k}><td>{k === 'No reason yet' ? <span className="muted">{k}</span> : <span className="uk-tag">{k}</span>}</td><td className="num">{num(a.n)}</td><td className="num">{num(a.v)}</td></tr>)}
              {!reasons.length && <tr><td colSpan={3} className="muted" style={{ padding: 16 }}>Nothing was left unsent.</td></tr>}</tbody></table></div></div>

        <div className="uk-card" style={{ marginTop: 14 }}><h2>Pending invoices · {num(pending.length)}</h2>
          <p className="muted">Every student whose invoice was not sent in this period, with the reason written in the tracker.</p>
          <div className="table-wrap"><table className="ix-t" style={{ width: '100%' }}><thead><tr><th>Month</th><th>CAS ID</th><th>Student</th><th>Type</th><th>Country</th><th>Vertical</th><th className="num">Invoice (INR)</th><th>Reason</th></tr></thead>
            <tbody>{pending.slice(0, 300).map((r) => <tr key={r.mk + r.snap.cas_id}><td>{monthLabel(`${r.mk}-01`).slice(0, 3)} {r.mk.slice(2, 4)}</td><td><b>{r.snap.cas_id}</b></td><td>{r.snap.name}</td><td>{isNew(r) ? 'New admission' : 'Active'}</td><td>{r.snap.country ?? '—'}</td><td>{vNames(r)}</td><td className="num">{num(amt(r))}</td><td>{r.note.trim() ? <span className="uk-tag">{r.note}</span> : <span className="muted">No reason yet</span>}</td></tr>)}
              {!pending.length && <tr><td colSpan={8} className="muted" style={{ padding: 16 }}>Every invoice in this period was sent.</td></tr>}</tbody></table></div>
          {pending.length > 300 && <p className="muted" style={{ fontSize: 12 }}>Showing 300 of {num(pending.length)}. Narrow by month or vertical to see the rest.</p>}</div>
      </>}
    </InsightsShell>
  );
}
