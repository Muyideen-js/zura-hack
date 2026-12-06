import Link from 'next/link';
import { Reveal } from '../components/site/Motion.jsx';

function formatDate(value, timezone = 'Africa/Lagos', withYear = true) {
  if (!value) return 'TBA';
  return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', ...(withYear && { year: 'numeric' }), timeZone: timezone }).format(new Date(value));
}

function dateRange(event) {
  if (!event.starts_at) return 'Dates TBA';
  if (!event.ends_at) return formatDate(event.starts_at, event.timezone);
  return `${formatDate(event.starts_at, event.timezone, false)} – ${formatDate(event.ends_at, event.timezone)}`;
}

function statusLabel(status) {
  return {
    registration_open: 'Registration open',
    published: 'Coming soon',
    live: 'Live now',
    judging: 'Judging',
    completed: 'Completed',
    archived: 'Archived',
  }[status] || 'Coming soon';
}

const FORMATS = { online: 'Online', in_person: 'In-person', both: 'Online + in-person' };

export default function Hackathons({ events }) {
  return (
    <main id="main" className="hks">
      <div className="shell">
        <Reveal now className="hks-head">
          <h1>Hackathons</h1>
          <span className="mono">{events.length} {events.length === 1 ? 'event' : 'events'}</span>
        </Reveal>

        {events.length ? (
          <ul className="hks-grid">
            {events.map((event, i) => {
              const open = event.status === 'registration_open' || event.status === 'live';
              const prize = event.tracks?.find((t) => t.prize)?.prize;
              return (
                <Reveal as="li" key={event.id} delay={0.1 + i * 0.06}>
                  <Link className={`hks-card${open ? ' is-open' : ''}`} href={`/hackathon/${event.slug}`}>
                    <div className="hks-card-top mono">
                      <span className="hks-status">{open && <i aria-hidden="true"></i>}{statusLabel(event.status)}</span>
                      <span>{String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <h2>{event.name}</h2>
                    <dl className="hks-card-meta">
                      <div><dt className="mono">Dates</dt><dd>{dateRange(event)}</dd></div>
                      <div><dt className="mono">Format</dt><dd>{FORMATS[event.format] || 'TBA'}</dd></div>
                      {prize && <div><dt className="mono">Prize</dt><dd>{prize}</dd></div>}
                    </dl>
                    <span className="hks-card-link">View details <span aria-hidden="true">&rarr;</span></span>
                  </Link>
                </Reveal>
              );
            })}
          </ul>
        ) : (
          <p className="hks-empty">No hackathons yet. Check back soon.</p>
        )}
      </div>
    </main>
  );
}
