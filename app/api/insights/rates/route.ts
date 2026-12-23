import { NextResponse } from 'next/server';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';
import { fetchRatesNow } from '@/lib/insights';

/** Fetch today's rates now (admins). The daily job does the same at 10:30 India time. */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  try { const r = await fetchRatesNow(); await audit(user.id, 'insights.rates.fetch', r); return NextResponse.json({ ok: true, ...r }); }
  catch (e) { throw new HttpError(502, `Could not fetch rates: ${(e as Error).message}`); }
});
