import { NextResponse } from 'next/server';
import { apiUser, handler, HttpError } from '@/lib/auth';
import { parseZoho } from '@/lib/zohoParse';

/** Reads one Zoho Books file and returns its total, so the screen can show it straight after upload. */
export const POST = handler(async (req) => {
  await apiUser(req, { admin: true });
  const f = (await req.formData()).get('file');
  if (!(f instanceof File)) throw new HttpError(400, 'Choose a file');
  if (f.size > 8_000_000) throw new HttpError(400, 'That file is too large');
  try { return NextResponse.json(parseZoho(await f.arrayBuffer(), f.name)); }
  catch (e) { throw new HttpError(400, (e as Error).message); }
});
