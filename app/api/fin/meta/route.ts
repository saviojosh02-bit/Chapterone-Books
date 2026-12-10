import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

type Row = { bu?: string; dept?: string; amt?: number };

/** Saves one month of the Facebook wallet: Meta's spend, the GST in it and the split by vertical and department. */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const b = (await req.json()) as { m?: string; rate?: number; spend?: number; gst?: number | null; rows?: Row[]; remove?: boolean };
  const m = String(b.m ?? '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new HttpError(400, 'Bad month');
  if (b.remove) {
    await sql`DELETE FROM fin_meta_month WHERE m = ${m}`;
    await audit(user.id, 'fin_meta_delete', { m });
    return NextResponse.json({ ok: true });
  }
  const num = (v: unknown, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const rows = (b.rows ?? []).slice(0, 60).map((r) => ({ bu: String(r.bu ?? '').slice(0, 120), dept: String(r.dept ?? '').slice(0, 120), amt: Math.round(num(r.amt) * 100) / 100 }));
  const rate = Math.min(100, Math.max(0, num(b.rate, 18)));
  const spend = Math.max(0, num(b.spend));
  const gst = b.gst == null ? null : Math.max(0, num(b.gst));
  await sql`INSERT INTO fin_meta_month (m, rate, spend, gst, rows, updated_at) VALUES (${m}, ${rate}, ${spend}, ${gst}, ${sql.json(rows as never)}, now())
    ON CONFLICT (m) DO UPDATE SET rate = EXCLUDED.rate, spend = EXCLUDED.spend, gst = EXCLUDED.gst, rows = EXCLUDED.rows, updated_at = now()`;
  await audit(user.id, 'fin_meta_save', { m, rows: rows.length });
  return NextResponse.json({ ok: true });
});
