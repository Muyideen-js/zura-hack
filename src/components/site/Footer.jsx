import Link from 'next/link';
import { NAV } from './nav.js';
import { createClient } from '@supabase/supabase-js';
import EmailCopy from './EmailCopy.jsx';

const FORMATS = { online: 'Online', in_person: 'In-person', both: 'Online + in-person' };

// The next event that hasn't ended, refreshed every 5 minutes.
async function nextEvent() {
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      global: { fetch: (url, opts) => fetch(url, { ...opts, next: { revalidate: 300 } }) },
    });
    const { data } = await supabase
      .from('hackathons')
      .select('slug,name,format,timezone,starts_at,ends_at,registration_opens_at,registration_closes_at')
      .not('status', 'in', '(draft,completed,archived)')
      .gt('ends_at', new Date().toISOString())
      .order('starts_at', { ascending: true })
      .limit(1);
    return data?.[0] || null;
  } catch {
    return null;
  }
}

function dateRange(start, end, timeZone) {
  if (!start) return 'TBA';
  const fmt = (opts) => new Intl.DateTimeFormat('en-GB', { timeZone, ...opts });
  const full = (d) => fmt({ day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d));
  if (!end) return full(start);
  const month = fmt({ month: 'short', year: 'numeric' });
  if (month.format(new Date(start)) !== month.format(new Date(end))) return `${full(start)} – ${full(end)}`;
  return `${fmt({ day: 'numeric' }).format(new Date(start))}–${full(end)}`;
}

function registration(ev, timeZone) {
  const now = Date.now();
  if (ev.registration_opens_at && now < new Date(ev.registration_opens_at).getTime()) {
    return 'Opens ' + new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'short' }).format(new Date(ev.registration_opens_at));
  }
  if (ev.registration_closes_at && now > new Date(ev.registration_closes_at).getTime()) return 'Closed';
  return 'Open now';
}

export default async function Footer() {
  const ev = await nextEvent();
  const tz = ev?.timezone || 'Africa/Lagos';
  return (
    <footer className="ftr">
      <div className="shell">
        <div className="ftr-panel">
          <div className="ftr-top">
            <div className="ftr-cta">
              <p className="ftr-kicker mono">Got an idea in the group chat?</p>
              <h2 className="ftr-title">Build it <span>with us.</span></h2>
              <div className="row-gap">
                <Link href="/hackathon" className="btn btn-signal">Find a hackathon <span aria-hidden="true">&rarr;</span></Link>
                <Link href="/sponsors" className="btn btn-line">Partner with us</Link>
              </div>
            </div>
            {ev ? (
              <Link href={`/hackathon/${ev.slug}`} className="ftr-status">
                <div className="ftr-status-top mono">
                  <span><i aria-hidden="true"></i>Next edition</span>
                  <span>{ev.starts_at ? new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric' }).format(new Date(ev.starts_at)) : ''}</span>
                </div>
                <p className="ftr-status-big">{ev.name}</p>
                <dl className="ftr-status-list">
                  <div><dt className="mono">Format</dt><dd>{FORMATS[ev.format] || 'Online'}</dd></div>
                  <div><dt className="mono">Dates</dt><dd>{dateRange(ev.starts_at, ev.ends_at, tz)}</dd></div>
                  <div><dt className="mono">Registration</dt><dd>{registration(ev, tz)}</dd></div>
                </dl>
              </Link>
            ) : (
              <div className="ftr-status">
                <div className="ftr-status-top mono"><span><i aria-hidden="true"></i>Next edition</span></div>
                <p className="ftr-status-big">Coming soon</p>
                <dl className="ftr-status-list">
                  <div><dt className="mono">Updates</dt><dd>@zura_hack on X</dd></div>
                </dl>
              </div>
            )}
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
