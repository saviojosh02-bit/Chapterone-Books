import { NextResponse } from 'next/server';
import { fetchRatesNow } from '@/lib/insights';

/** Called by the scheduler at 10:30 India time (05:00 UTC) every day. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  try { return NextResponse.json({ ok: true, ...(await fetchRatesNow()) }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 502 }); }
}
