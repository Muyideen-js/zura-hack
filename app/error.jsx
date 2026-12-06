'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({ error, reset }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main id="main" className="hks nf">
      <div className="shell">
        <p className="mono nf-code">Error / Something broke</p>
        <h1>That didn&apos;t work.</h1>
        <p className="nf-lede">Something went wrong on our side. Try again, and if it keeps happening email hack@zura.com.ng.</p>
        <div className="row-gap">
          <button type="button" className="btn btn-signal" onClick={() => reset()}>Try again <span aria-hidden="true">&rarr;</span></button>
          <Link href="/" className="btn btn-line">Go home</Link>
        </div>
      </div>
    </main>
  );
}
