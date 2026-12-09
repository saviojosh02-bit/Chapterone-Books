import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { apiUser, audit, handler, HttpError } from '@/lib/auth';

const TABLES = { bus: 'business_units', departments: 'departments', categories: 'expense_categories', entities: 'entities' } as const;

/** Add, rename, or activate/deactivate an item in a reference list. Items are never deleted so history stays intact. */
export const POST = handler(async (req) => {
  const user = await apiUser(req, { admin: true });
  const { list, action, id, name } = await req.json() as { list: keyof typeof TABLES; action: 'add' | 'rename' | 'toggle'; id?: number; name?: string };
  const table = TABLES[list];
  if (!table) throw new HttpError(400, 'Unknown list');
  const nm = String(name ?? '').trim().slice(0, 100);
  if ((action === 'add' || action === 'rename') && !nm) throw new HttpError(400, 'Enter a name');
  try {
    if (action === 'add') {
      if (list === 'entities') await sql`INSERT INTO entities (name, short_name, sort) VALUES (${nm}, ${nm}, (SELECT coalesce(max(sort),0)+1 FROM entities))`;
      else await sql`INSERT INTO ${sql(table)} (name, sort) VALUES (${nm}, (SELECT coalesce(max(sort),0)+1 FROM ${sql(table)}))`;
    } else if (action === 'rename') {
      await sql`UPDATE ${sql(table)} SET name = ${nm} WHERE id = ${id!}`;
    } else if (action === 'toggle' && list !== 'entities') {
      await sql`UPDATE ${sql(table)} SET active = NOT active WHERE id = ${id!}`;
    } else throw new HttpError(400, 'Invalid action');
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new HttpError(400, `“${nm}” already exists`);
    throw e;
  }
  await audit(user.id, 'list_changed', { list, action, id, name: nm });
  return NextResponse.json({ ok: true });
});
