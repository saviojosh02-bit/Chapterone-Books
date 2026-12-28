import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { createHash, randomBytes } from 'node:crypto';
import { sql } from './db';
import { levelFor, wsForApi, type Perms } from './access';
import { wsForPath } from './workspaces';

export const SESSION_COOKIE = 'cb_session';
const SESSION_DAYS = 14;

export type User = { id: number; email: string; name: string; role: 'admin' | 'member'; perms: Perms | null };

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
    SELECT u.id, u.email, u.name,
           CASE WHEN a.is_admin THEN 'admin' ELSE 'member' END AS role,
           a.perms AS perms
    FROM sessions s JOIN users u ON u.id = s.user_id
    JOIN access_list a ON a.email = lower(u.email) AND a.active
    WHERE s.token_hash = ${hashToken(t)} AND s.expires_at > now() AND u.active`;
  return rows[0] ?? null;
}

/** For server components/pages: redirects to /login when signed out. */
export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect('/login');
  // Workspace access: the proxy passes the page path along; the picker and sign-in pages are always open.
  const path = (await headers()).get('x-pathname');
  if (path && path !== '/workspaces' && path !== '/login' && levelFor(u, wsForPath(path).key) === 'none') redirect('/workspaces?denied=1');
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
  const ws = wsForApi(new URL(req.url).pathname);
  const lvl = ws ? levelFor(u, ws) : null;
  if (ws && lvl === 'none') throw new HttpError(403, 'You do not have access to this workspace');
  // Changes (POST, PUT, PATCH, DELETE) need an admin, or edit access to that workspace.
  if (u.role !== 'admin' && req.method !== 'GET' && req.method !== 'HEAD' && lvl !== 'edit') throw new HttpError(403, 'View-only access: ask an admin for edit access to make changes');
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
  if (req) return new URL(req.url).origin; // the address the person actually used, so the custom domain and the vercel.app address both work
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  return 'http://localhost:3000';
}
