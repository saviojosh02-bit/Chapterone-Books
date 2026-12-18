import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

type MapIn = { bank: number; map: Record<string, unknown> | null };
type CardIn = { id: string; bu?: string; dept?: string; cat?: string; am?: string; paid?: number | null; note?: string; gst?: number; split?: { bu: string; dept: string; pct: number }[] | null };
type PayIn = { id: string; bank?: number | null } & Record<string, unknown>;
const CLS = new Set(['op', 'pay', 'card', 'adv', 'non', 'int', 'dep']);
const DK = new Set(['fee', 'internal', 'transfer', 'tax', 'interest', 'loan', 'other']);

/** Saves what changed in the workspace: withdrawal mappings, card transaction mappings, payslip edits. */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const body = (await req.json()) as { maps?: MapIn[]; cards?: CardIn[]; pays?: PayIn[]; opts?: { kind: string; name: string }[]; notes?: { page: string; body: string }[] };
  const maps = body.maps ?? [], cards = body.cards ?? [], pays = body.pays ?? [];
  if (maps.length + cards.length + pays.length > 3000) throw new HttpError(400, 'Too many changes at once');
  for (const m of maps) {
    if (!Number.isInteger(m.bank)) throw new HttpError(400, 'Bad bank transaction');
    if (m.map && !CLS.has(String(m.map.cls))) throw new HttpError(400, 'Unknown mapping type');
    if (m.map && m.map.cls === 'dep' && !DK.has(String(m.map.dk))) throw new HttpError(400, 'Unknown deposit type');
  }
  await sql.begin(async (tx) => {
    for (const m of maps) {
      if (!m.map) await tx`DELETE FROM fin_bank_map WHERE bank_id = ${m.bank}`;
      else await tx`INSERT INTO fin_bank_map (bank_id, data, updated_by, updated_at) VALUES (${m.bank}, ${tx.json(m.map as never)}, ${user.id}, now())
        ON CONFLICT (bank_id) DO UPDATE SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, updated_at = now()`;
    }
    for (const n of (body.notes ?? []).slice(0, 100)) {
      if (!/^(bank|card|expenses|payroll|f:(bank|card|pay):[\w-]+)$/.test(n.page)) continue;
      if (n.page.startsWith('f:') && !String(n.body ?? '').trim()) { await tx`DELETE FROM fin_note WHERE page = ${n.page}`; continue; }
      await tx`INSERT INTO fin_note (page, body, updated_at) VALUES (${n.page}, ${String(n.body ?? '').slice(0, 4000)}, now()) ON CONFLICT (page) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`;
    }
    for (const o of (body.opts ?? []).slice(0, 50)) {
      const nm = String(o.name ?? '').trim().slice(0, 80);
      if (o.kind === 'cat' && nm) await tx`INSERT INTO expense_categories (name, sort) VALUES (${nm}, (SELECT coalesce(max(sort),0)+1 FROM expense_categories)) ON CONFLICT (name) DO UPDATE SET active = true`;
    }
    for (const c of cards) {
      const data = { bu: c.bu ?? '', dept: c.dept ?? '', cat: c.cat ?? '', am: c.am ?? null, note: c.note ?? '', gst: Number(c.gst) || 0, split: c.split ?? null };
      await tx`UPDATE fin_card SET paid = ${c.paid ?? null}, data = data || ${tx.json(data)}, updated_by = ${user.id}, updated_at = now() WHERE id = ${c.id}`;
    }
    for (const p of pays) {
      const { id, bank, ...rest } = p;
      await tx`UPDATE fin_payslip SET bank = ${bank ?? null}, data = data || ${tx.json(rest as never)}, updated_by = ${user.id}, updated_at = now() WHERE id = ${id}`;
    }
  });
  await audit(user.id, 'fin_sync', { maps: maps.map((m) => m.bank), cards: cards.length, pays: pays.length });
  return NextResponse.json({ ok: true });
});
