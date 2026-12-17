import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { createHash, randomBytes } from 'node:crypto';
import { sql } from './db';

export const SESSION_COOKIE = 'cb_session';
const SESSION_DAYS = 14;

export type User = { id: number; email: string; name: string; role: 'admin' | 'member' };

export function newToken() { return randomBytes(32).toString('base64url'); }
export function hashToken(t: string) { return createHash('sha256').update(t).digest('hex'); }

export async function createSession(userId: number) {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await sql`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (${hashToken(token)}, ${userId}, ${expires})`;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(t)}`;
  jar.delete(SESSION_COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (!t) return null;
  const rows = await sql<User[]>`
    SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(t)} AND s.expires_at > now() AND u.active`;
  return rows[0] ?? null;
}

/** For server components/pages: redirects to /login when signed out. */
export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect('/login');
  return u;
}

export class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** For route handlers. Checks session and, on mutating requests, same-origin. */
export async function apiUser(req: Request, opts?: { admin?: boolean }): Promise<User> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.get('origin');
    const h = await headers();
    const host = h.get('x-forwarded-host') ?? h.get('host');
    if (origin && host && new URL(origin).host !== host) throw new HttpError(403, 'Cross-origin request blocked');
  }
  const u = await currentUser();
  if (!u) throw new HttpError(401, 'Please sign in');
  if (opts?.admin && u.role !== 'admin') throw new HttpError(403, 'Admins only');
  // Members have view-only access: every change (POST, PUT, PATCH, DELETE) needs an admin.
  if (u.role !== 'admin' && req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(403, 'View-only access: changes can only be made by an admin');
  return u;
}

/** Wraps a route handler with JSON error handling. */
export function handler<T extends unknown[]>(fn: (req: Request, ...rest: T) => Promise<Response>) {
  return async (req: Request, ...rest: T) => {
    try { return await fn(req, ...rest); }
    catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
  };
}

export async function audit(userId: number | null, action: string, detail: unknown = {}) {
  await sql`INSERT INTO audit_log (user_id, action, detail) VALUES (${userId}, ${action}, ${sql.json(detail as never)})`;
}

export function appUrl(req?: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  if (req) return new URL(req.url).origin;
  return 'http://localhost:3000';
}
