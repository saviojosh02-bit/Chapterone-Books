import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/** Passes the page path on to the server so every page can check the person's access to its workspace. */
export function proxy(request: NextRequest) {
  const h = new Headers(request.headers);
  h.set('x-pathname', request.nextUrl.pathname);
  return NextResponse.next({ request: { headers: h } });
}

export const config = { matcher: ['/((?!api|_next/static|_next/image|.*\\..*).*)'] };
