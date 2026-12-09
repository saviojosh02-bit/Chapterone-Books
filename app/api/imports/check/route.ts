import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, handler, HttpError } from '@/lib/auth';

/** Given dedupe keys (in file order), returns indexes already present for this account. */
export const POST = handler(async (req) => {
  await apiUser(req);
  const { kind, accountId, keys } = await req.json() as { kind: 'bank' | 'card'; accountId: number; keys: string[] };
  if (!Array.isArray(keys) || keys.length > 20000) throw new HttpError(400, 'Too many rows');
  const uniq = [...new Set(keys)];
  const existing = kind === 'bank'
    ? await sql`SELECT dedupe_key, count(*)::int AS n FROM bank_transactions WHERE bank_account_id=${accountId} AND dedupe_key = ANY(${uniq}) GROUP BY 1`
    : await sql`SELECT dedupe_key, count(*)::int AS n FROM card_transactions WHERE card_account_id=${accountId} AND dedupe_key = ANY(${uniq}) GROUP BY 1`;
  const left = new Map(existing.map((r) => [r.dedupe_key as string, r.n as number]));
  const dupIdx: number[] = [];
  keys.forEach((k, i) => { const n = left.get(k) ?? 0; if (n > 0) { dupIdx.push(i); left.set(k, n - 1); } });
  return NextResponse.json({ duplicates: dupIdx });
});
