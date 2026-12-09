import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';
/** Public health check: confirms the database is reachable and migrated. Returns no business data. */
export async function GET() {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL && !process.env.POSTGRES_URL_NON_POOLING)
    return NextResponse.json({ ok: false, database: 'not configured' }, { status: 503 });
  try {
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM business_units`;
    return NextResponse.json({ ok: true, database: 'connected', schema: n > 0 ? 'ready' : 'empty' });
  } catch (e) {
    return NextResponse.json({ ok: false, database: 'error', detail: (e as Error).message.slice(0, 120) }, { status: 500 });
  }
}
