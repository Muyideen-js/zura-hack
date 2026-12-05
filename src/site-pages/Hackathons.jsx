import Link from 'next/link';
import { Reveal, Words } from '../components/site/Motion.jsx';

function formatDate(value, timezone = 'Africa/Lagos') {
  if (!value) return 'Date to be announced';
  return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(new Date(value));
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

export default function Hackathons({ events }) {
  return (
    <main id="main">
      <section className="ph hk-list-hero">
        <div className="shell">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Hackathons</span></Reveal>
          <Words now as="h1" className="ph-title" text="Find your next *build.*" />
          <Reveal now as="p" className="ph-lede" delay={0.2}>Explore Zura Hack events, find the one that fits and build something people can use.</Reveal>
        </div>
      </section>

      <section className="sec" aria-labelledby="events-h">
        <div className="shell">
          <div className="shead shead-stack"><Reveal className="shead-meta mono"><span className="shead-index">[01]</span><span>All events</span></Reveal><Words text="Hackathons for *builders.*" id="events-h" className="shead-title" /></div>
          {events.length ? (
            <div className="hks-grid">
              {events.map((event, i) => (
                <Reveal as="article" className={`hks-card${i === 0 ? ' hks-card-featured' : ''}`} key={event.id} delay={i * 0.06}>
                  <div className="hks-card-top mono"><span>{String(i + 1).padStart(2, '0')}</span><span>{statusLabel(event.status)}</span></div>
                  <div className="hks-card-body"><h2>{event.name}</h2><p>{event.summary || 'A Zura Hack event for people who build.'}</p></div>
                  <div className="hks-card-meta mono"><span>{event.format === 'online' ? 'Online' : event.format === 'in_person' ? 'In-person' : 'Online + in-person'}</span><span>{formatDate(event.starts_at, event.timezone)}</span></div>
                  <Link className="hks-card-link" href={`/hackathon/${event.slug}`}>View hackathon <span aria-hidden="true">&rarr;</span></Link>
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="hks-empty"><span className="mono">No events published yet</span><h2>Something good is coming.</h2><p>We&apos;re preparing the next Zura Hack. Register to hear when it opens.</p><Link className="btn btn-signal" href="/register">Register <span aria-hidden="true">&rarr;</span></Link></div>
          )}
        </div>
      </section>
    </main>
  );
}
