import { NextResponse } from 'next/server';

// zura-hack.vercel.app is only a doorway for links shared on X (which currently
// blocks zura.com.ng). The public pages people land on open there as normal; anything
// account-related (sign up, sign in, dashboard, profile, admin, judging) moves to the
// main domain, so everyone signs up and uses the site on www.zura.com.ng.
const MAIN = 'https://www.zura.com.ng';
const LANDING = [/^\/$/, /^\/hackathon(\/[^/]+)?\/?$/, /^\/tracks\/?$/, /^\/sponsors\/?$/, /^\/code-of-conduct\/?$/];

export function middleware(req) {
  const host = req.headers.get('host') || '';
  if (!host.endsWith('.vercel.app')) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  if (LANDING.some((re) => re.test(pathname))) return NextResponse.next();
  return NextResponse.redirect(`${MAIN}${pathname}${search}`, 307);
}

export const config = {
  // Pages only: skip Next assets, images, share images and files like robots.txt.
  matcher: ['/((?!_next/|brand/|favicon|logo|.*opengraph-image|robots.txt|sitemap.xml|.*\\.[a-z0-9]+$).*)'],
};
