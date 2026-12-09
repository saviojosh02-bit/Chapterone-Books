import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

const probes: Record<string, () => PromiseLike<unknown>> = {
  select_1: () => sql`SELECT 1`,
  users: () => sql`SELECT count(*) FROM users`,
  sessions: () => sql`SELECT count(*) FROM sessions`,
  revenue_entries: () => sql`SELECT count(*) FROM revenue_entries`,
  bank_transactions: () => sql`SELECT count(*) FROM bank_transactions`,
  v_accrual_lines: () => sql`SELECT count(*) FROM v_accrual_lines`,
  v_cash_paid_lines: () => sql`SELECT count(*) FROM v_cash_paid_lines`,
  v_withdrawal_split: () => sql`SELECT count(*) FROM v_withdrawal_split`,
};
async function timed(fn: () => PromiseLike<unknown>) {
  const t = Date.now();
  const r = await Promise.race([Promise.resolve(fn()).then(() => 'ok', (e: Error) => `error: ${e.message.slice(0, 60)}`), new Promise<string>((res) => setTimeout(() => res('timeout>8s'), 8000))]);
  return `${r} ${Date.now() - t}ms`;
}

/** Public health check: confirms the database is reachable and migrated. Returns no business data.
 *  `?deep=1` also times a few simple queries, to find slow or stuck parts. */
export async function GET(req: Request) {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL && !process.env.POSTGRES_URL_NON_POOLING)
    return NextResponse.json({ ok: false, database: 'not configured' }, { status: 503 });
  try {
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM business_units`;
    const out: Record<string, unknown> = { ok: true, database: 'connected', schema: n > 0 ? 'ready' : 'empty', region: process.env.VERCEL_REGION };
    if (new URL(req.url).searchParams.get('deep')) {
      const names = Object.keys(probes);
      const res = await Promise.all(names.map((k) => timed(probes[k])));
      out.probes = Object.fromEntries(names.map((k, i) => [k, res[i]]));
    }
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ ok: false, database: 'error', detail: (e as Error).message.slice(0, 120) }, { status: 500 });
  }
}
