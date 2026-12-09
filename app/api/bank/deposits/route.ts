import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { BANK_DEPOSIT_CATS } from '@/lib/labels';

/** Classify deposits: operating income / non-operating / internal transfer, or clear (null). */
export const POST = handler(async (req) => {
  const user = await apiUser(req);
  const { ids, category } = await req.json() as { ids: number[]; category: string | null };
  if (!Array.isArray(ids) || !ids.length) throw new HttpError(400, 'Select deposits');
  if (category !== null && !(category in BANK_DEPOSIT_CATS)) throw new HttpError(400, 'Invalid classification');
  const r = await sql`UPDATE bank_transactions SET category=${category}, mapped_by=${user.id}, mapped_at=now()
    WHERE id = ANY(${ids}) AND amount > 0 RETURNING id`;
  await audit(user.id, 'deposits_classified', { ids, category });
  return NextResponse.json({ ok: true, updated: r.length });
});
