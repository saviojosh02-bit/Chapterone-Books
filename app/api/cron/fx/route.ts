import { NextResponse } from 'next/server';
import { fetchRatesNow } from '@/lib/insights';

/** Called by the scheduler once a day. The plan runs it any time in the 03:00 UTC hour (08:30 to 09:29 India time), so the day's rate is stored before 10:00. The first rate stored for a day is kept for that day. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  try { return NextResponse.json({ ok: true, ...(await fetchRatesNow()) }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 502 }); }
}
