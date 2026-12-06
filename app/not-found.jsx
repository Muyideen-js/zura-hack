import Link from 'next/link';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <main id="main" className="hks nf">
      <div className="shell">
        <p className="mono nf-code">404 / Not found</p>
        <h1>This page didn&apos;t ship.</h1>
        <p className="nf-lede">The link may be old or mistyped. Try one of these instead.</p>
        <div className="row-gap">
          <Link href="/hackathon" className="btn btn-signal">See hackathons <span aria-hidden="true">&rarr;</span></Link>
          <Link href="/" className="btn btn-line">Go home</Link>
        </div>
      </div>
    </main>
  );
}
