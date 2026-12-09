import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const b = await req.json() as { kind: 'bank' | 'card'; id?: number; name: string; institution: string; last4: string; entity_id: number; active?: boolean };
  const name = String(b.name || '').trim().slice(0, 100);
  if (!name) throw new HttpError(400, 'Enter an account name');
  if (!b.entity_id) throw new HttpError(400, 'Choose the entity');
  const last4 = String(b.last4 || '').replace(/\D/g, '').slice(-4);
  const inst = String(b.institution || '').trim().slice(0, 100);
  try {
    if (b.kind === 'bank') {
      if (b.id) await sql`UPDATE bank_accounts SET name=${name}, bank=${inst}, last4=${last4}, entity_id=${b.entity_id}, active=${b.active ?? true} WHERE id=${b.id}`;
      else await sql`INSERT INTO bank_accounts (name, bank, last4, entity_id) VALUES (${name}, ${inst}, ${last4}, ${b.entity_id})`;
    } else if (b.kind === 'card') {
      if (b.id) await sql`UPDATE card_accounts SET name=${name}, issuer=${inst}, last4=${last4}, entity_id=${b.entity_id}, active=${b.active ?? true} WHERE id=${b.id}`;
      else await sql`INSERT INTO card_accounts (name, issuer, last4, entity_id) VALUES (${name}, ${inst}, ${last4}, ${b.entity_id})`;
    } else throw new HttpError(400, 'Invalid kind');
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new HttpError(400, `An account named “${name}” already exists`);
    throw e;
  }
  await audit(user.id, 'account_saved', { ...b, last4 });
  return NextResponse.json({ ok: true });
});
