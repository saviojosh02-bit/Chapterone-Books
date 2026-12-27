import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError, audit } from '@/lib/auth';
import { GROUPS } from '@/lib/paycalc';

export const dynamic = 'force-dynamic';

/** Rates and work-location mapping, admins only. A new rate only affects months that are still open; closed months keep what they were paid. */
export const POST = handler(async (req) => {
  const u = await apiUser(req, { admin: true });
  const b = (await req.json()) as { type?: string; kind?: string; bu?: string; rate?: number; eff?: string; loc?: string; project?: string };
  if (b.type === 'rate') {
    const kind = b.kind ?? '', bu = kind === 'batch' ? (b.bu ?? '') : '';
    if (!['batch', 'demo', 'half'].includes(kind)) throw new HttpError(400, 'Unknown rate');
    if (kind === 'batch' && !(GROUPS as readonly string[]).includes(bu)) throw new HttpError(400, 'Pick a vertical for the batch rate');
    const rate = Number(b.rate); if (!Number.isFinite(rate) || rate < 0 || rate > 100000) throw new HttpError(400, 'Rate must be a positive number');
    if (!b.eff || !/^\d{4}-\d{2}-\d{2}$/.test(b.eff)) throw new HttpError(400, 'Pick an effective date');
    await sql`INSERT INTO pay_rate (kind, bu, rate, eff) VALUES (${kind}, ${bu}, ${rate}, ${b.eff}) ON CONFLICT (kind, bu, eff) DO UPDATE SET rate = EXCLUDED.rate`;
    await audit(u.id, 'paycalc.rate', { kind, bu, rate, eff: b.eff });
    return NextResponse.json({ ok: true });
  }
  if (b.type === 'loc') {
    const loc = (b.loc ?? '').trim().slice(0, 80), project = (b.project ?? '').trim().slice(0, 80);
    if (!loc) throw new HttpError(400, 'Work location is required');
    await sql`INSERT INTO pay_loc (loc, project) VALUES (${loc}, ${project}) ON CONFLICT (loc) DO UPDATE SET project = EXCLUDED.project`;
    await audit(u.id, 'paycalc.loc', { loc, project });
    return NextResponse.json({ ok: true });
  }
  throw new HttpError(400, 'Unknown setup change');
});
