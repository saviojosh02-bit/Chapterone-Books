import { NextResponse } from 'next/server';
import { createHash, randomBytes } from 'node:crypto';
import { appUrl } from '@/lib/auth';

/** Starts Google sign-in: authorization-code flow with state and PKCE. The client ID and secret come from environment variables only. */
export async function GET(req: Request) {
  const id = process.env.GOOGLE_CLIENT_ID;
  const base = appUrl(req);
  if (!id || !process.env.GOOGLE_CLIENT_SECRET) return NextResponse.redirect(`${base}/login?err=not_set`);
  const state = randomBytes(24).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.searchParams.set('client_id', id);
  u.searchParams.set('redirect_uri', `${base}/api/auth/google/callback`);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('scope', 'openid email profile');
  u.searchParams.set('state', state);
  u.searchParams.set('code_challenge', challenge);
  u.searchParams.set('code_challenge_method', 'S256');
  u.searchParams.set('prompt', 'select_account');
  const res = NextResponse.redirect(u.toString());
  res.cookies.set('cb_oauth', `${state}.${verifier}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google', maxAge: 600 });
  return res;
}
