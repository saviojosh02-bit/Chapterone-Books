import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { appUrl, audit, createSession } from '@/lib/auth';

/** Finishes Google sign-in. Only whitelisted, active emails get a session; anyone else is turned away and nothing is saved. */
export async function GET(req: Request) {
  const base = appUrl(req);
  const fail = (err: string) => { const r = NextResponse.redirect(`${base}/login?err=${err}`); r.cookies.delete('cb_oauth'); return r; };
  const url = new URL(req.url);
  const cookie = (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith('cb_oauth='))?.slice(9) || '';
  const [state, verifier] = cookie.split('.');
  const code = url.searchParams.get('code');
  if (url.searchParams.get('error') || !code || !state || !verifier || state !== url.searchParams.get('state')) return fail('google_failed');
  const id = process.env.GOOGLE_CLIENT_ID, secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) return fail('not_set');

  let claims: { iss?: string; aud?: string; exp?: number; email?: string; email_verified?: boolean; name?: string };
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: `${base}/api/auth/google/callback`, grant_type: 'authorization_code', code_verifier: verifier }),
    });
    if (!r.ok) return fail('google_failed');
    const t = await r.json() as { id_token?: string };
    // The ID token comes straight from Google's token endpoint over TLS, so it is trusted once its claims check out.
    claims = JSON.parse(Buffer.from(String(t.id_token).split('.')[1], 'base64url').toString());
  } catch { return fail('google_failed'); }
  if (claims.aud !== id || !/^(https:\/\/)?accounts\.google\.com$/.test(String(claims.iss)) || !claims.exp || claims.exp * 1000 < Date.now()) return fail('google_failed');
  const email = String(claims.email || '').toLowerCase().trim();
  if (!email || claims.email_verified !== true) return fail('google_failed');

  const [a] = await sql`SELECT email, name, is_admin, active FROM access_list WHERE email = ${email}`;
  if (!a || !a.active) { await audit(null, 'google_denied', { email }); return fail('denied'); }

  const name = a.name || claims.name || '';
  const [u] = await sql`INSERT INTO users (email, name, password_hash, role) VALUES (${email}, ${name}, '', ${a.is_admin ? 'admin' : 'member'})
    ON CONFLICT (email) DO UPDATE SET active = true, role = EXCLUDED.role, name = CASE WHEN users.name = '' THEN EXCLUDED.name ELSE users.name END RETURNING id`;
  await sql`UPDATE access_list SET last_login_at = now() WHERE email = ${email}`;
  await createSession(u.id);
  await audit(u.id, 'login_google', { email });
  const res = NextResponse.redirect(`${base}/workspaces`);
  res.cookies.delete('cb_oauth');
  return res;
}
