import Link from 'next/link';
import { Reveal, SectionHead, Words } from '../components/site/Motion.jsx';
import { EventCountdown, RegistrationStatus } from '../components/site/EventCountdown.jsx';

const fallback = {
  summary: 'An online hackathon for builders everywhere.',
  description: 'Build something meaningful with developers, designers and founders from anywhere.',
  status: 'registration_open',
  starts_at: '2026-12-07T00:00:00+01:00',
  ends_at: '2026-12-20T23:59:00+01:00',
  tracks: [{ name: 'Open Build', description: 'Build anything meaningful. Surprise us.', prize: '$1,000' }],
};

function date(value, options = {}) {
  return new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', ...options }).format(new Date(value));
}

export default function Hackathon({ event }) {
  const data = event || fallback;
  const track = data.tracks?.[0] || fallback.tracks[0];
  return (
    <main id="main">
      <section className="ph hk-hero">
        <div className="shell">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Hackathon</span></Reveal>
          <Words now as="h1" className="ph-title" text="Zura Hack: *Beta Edition.*" />
          <Reveal now as="p" className="ph-lede" delay={0.2}>{data.summary}</Reveal>
          <Reveal now className="hk-meta mono" delay={0.3}><span>Online</span><span>07–20 Dec 2026</span><span>WAT</span></Reveal>
          <EventCountdown startsAt={data.starts_at} endsAt={data.ends_at} />
          <Reveal now className="row-gap" delay={0.4}>
            <RegistrationStatus opensAt={data.registration_opens_at} closesAt={data.registration_closes_at} />
            <a className="btn btn-line btn-lg" href="#details">Explore the event</a>
          </Reveal>
        </div>
      </section>

      <section className="sec" id="details" aria-labelledby="details-h">
        <div className="shell">
          <SectionHead index="01" kicker="The event" title="Build from *anywhere.*" id="details-h" lede={data.description} />
          <div className="hk-grid">
            <div className="hk-card hk-card-signal"><span className="mono">Dates</span><strong>{date(data.starts_at, { day: 'numeric', month: 'short' })} — {date(data.ends_at, { day: 'numeric', month: 'short', year: 'numeric' })}</strong><p>Two weeks to find a problem, build a real product and show the world what you made.</p></div>
            <div className="hk-card"><span className="mono">Format</span><strong>Online / WAT</strong><p>Join from wherever you build best. Teams, kickoff, mentors and demos happen online.</p></div>
            <div className="hk-card"><span className="mono">Prize pool</span><strong>$1,000</strong><p>One open track. Build anything meaningful and make the strongest case for your idea.</p></div>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="track-h">
        <div className="shell">
          <SectionHead index="02" kicker="The challenge" title="One track. *Your call.*" id="track-h" lede="There is no narrow brief for Beta Edition. Pick a problem that matters and make something people can use." />
          <article className="hk-track"><div><span className="mono">01 / Open track</span><h2>{track.name}</h2></div><div><p>{track.description}</p><strong>{track.prize || '$1,000'}</strong></div></article>
        </div>
      </section>

      <section className="fin hk-final" aria-labelledby="hk-final-h">
        <div className="shell">
          <Words as="h2" id="hk-final-h" className="fin-title" text="Ready to *build?*" />
          <Reveal as="p" className="fin-copy">Registration is open from 7 to 20 December. Bring an idea, a skill or just the curiosity to start.</Reveal>
          <Reveal delay={0.2}><Link className="btn btn-signal btn-lg" href="/register">Register for Beta Edition <span aria-hidden="true">&rarr;</span></Link></Reveal>
        </div>
      </section>
    </main>
  );
}
