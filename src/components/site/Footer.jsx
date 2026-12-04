import Link from 'next/link';
import { NAV } from './nav.js';
import EmailCopy from './EmailCopy.jsx';

export default function Footer() {
  return (
    <footer className="ftr">
      <div className="shell">
        <div className="ftr-panel">
          <div className="ftr-top">
            <div className="ftr-cta">
              <p className="ftr-kicker mono">Got an idea in the group chat?</p>
              <h2 className="ftr-title">Build it <span>with us.</span></h2>
              <div className="row-gap">
                <Link href="/register" className="btn btn-signal">Join the waitlist <span aria-hidden="true">&rarr;</span></Link>
                <Link href="/sponsors" className="btn btn-line">Partner with us</Link>
              </div>
            </div>
            <div className="ftr-status">
              <div className="ftr-status-top mono"><span><i aria-hidden="true"></i>Next edition</span><span>2026</span></div>
              <p className="ftr-status-big">Dates announcing soon</p>
              <dl className="ftr-status-list">
                <div><dt className="mono">Formats</dt><dd>In-person + online</dd></div>
                <div><dt className="mono">Open to</dt><dd>Devs, designers, founders</dd></div>
                <div><dt className="mono">Waitlist</dt><dd>Open now</dd></div>
              </dl>
            </div>
          </div>

          <div className="ftr-cols">
            <nav aria-label="Footer">
              <p className="ftr-label mono">Explore</p>
              <ul>{NAV.map((n) => <li key={n.href}><Link href={n.href}>{n.label}<span aria-hidden="true">&rarr;</span></Link></li>)}</ul>
            </nav>
            <div>
              <p className="ftr-label mono">Formats</p>
              <ul>
                <li><Link href="/#formats">In the room<span aria-hidden="true">&rarr;</span></Link></li>
                <li><Link href="/#formats">From anywhere<span aria-hidden="true">&rarr;</span></Link></li>
                <li><Link href="/tracks">Tracks and prizes<span aria-hidden="true">&rarr;</span></Link></li>
              </ul>
            </div>
            <div className="ftr-contact">
              <p className="ftr-label mono">Say hello</p>
              <EmailCopy email="hack@zura.com.ng" subject="Hello Zura Hack" />
              <a className="ftr-social" href="https://x.com/zura_hack" target="_blank" rel="noopener">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.9Zm-1.1 16.2h1.7L7.4 4.7H5.6Z" /></svg>
                Follow @zura_hack
              </a>
            </div>
          </div>

          <div className="ftr-bar">
            <span>&copy; 2026 Zura. Made for people who build.</span>
            <a href="#main" className="ftr-top-btn" aria-label="Back to top"><span aria-hidden="true">&uarr;</span></a>
          </div>
        </div>
      </div>

      <p className="ftr-word" aria-hidden="true">
        <span>Build.</span> <span>Ship.</span> <span>Demo.</span>
      </p>
    </footer>
  );
}
