import { NextResponse } from 'next/server';

// Everyone should use the main domain: any request to zura-hack.vercel.app
// (the project's production Vercel URL) is sent to the same path on www.zura.com.ng.
const MAIN = 'https://www.zura.com.ng';

export function middleware(req) {
  const host = req.headers.get('host') || '';
  if (host !== 'zura-hack.vercel.app') return NextResponse.next(); // preview deployments keep working
  const { pathname, search } = req.nextUrl;
  return NextResponse.redirect(`${MAIN}${pathname}${search}`, 308);
}

export const config = {
  // Everything except Next's own build files.
  matcher: ['/((?!_next/).*)'],
};
