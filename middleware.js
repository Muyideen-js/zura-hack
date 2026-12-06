import { NextResponse } from 'next/server';

// zura-hack.vercel.app is a doorway for links shared on X (which currently blocks
// zura.com.ng). The public pages people land on open there as normal, so X accepts
// the link; anything account-related (sign up, sign in, dashboard, profile, admin,
// judging) moves to the main domain, so everyone signs up and uses www.zura.com.ng.
// Once X unblocks zura.com.ng, redirect everything instead.
const MAIN = 'https://www.zura.com.ng';
const LANDING = [/^\/$/, /^\/hackathon(\/[^/]+)?\/?$/, /^\/tracks\/?$/, /^\/sponsors\/?$/, /^\/code-of-conduct\/?$/];

export function middleware(req) {
  const host = req.headers.get('host') || '';
  if (host !== 'zura-hack.vercel.app') return NextResponse.next(); // main domain and preview deployments
  const { pathname, search } = req.nextUrl;
  if (LANDING.some((re) => re.test(pathname))) return NextResponse.next();
  return NextResponse.redirect(`${MAIN}${pathname}${search}`, 307);
}

export const config = {
  // Pages only: skip Next assets, images, share images and files like robots.txt.
  matcher: ['/((?!_next/|brand/|favicon|apple-touch-icon|logo|.*opengraph-image|robots.txt|sitemap.xml|.*\\.[a-z0-9]+$).*)'],
};
