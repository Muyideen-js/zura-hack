import Link from 'next/link';
import { Reveal, SectionHead, Words } from '../components/site/Motion.jsx';
import { EventCountdown, RegistrationStatus } from '../components/site/EventCountdown.jsx';

const fallback = {
  name: 'Zura Hack: Beta Edition',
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
  const format = data.format === 'online' ? 'Online' : data.format === 'in_person' ? 'In-person' : 'Online + in-person';
  const dateRange = `${date(data.starts_at, { day: 'numeric', month: 'short' })} — ${date(data.ends_at, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return (
    <main id="main">
      <section className="ph hk-hero">
        <div className="shell">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Hackathon</span></Reveal>
          <Words now as="h1" className="ph-title" text={data.name || fallback.name} />
          <Reveal now as="p" className="ph-lede" delay={0.2}>{data.summary}</Reveal>
          <Reveal now className="hk-meta mono" delay={0.3}><span>{format}</span><span>{dateRange}</span><span>WAT</span></Reveal>
          <EventCountdown startsAt={data.starts_at} endsAt={data.ends_at} />
          <Reveal now className="row-gap" delay={0.4}>
            <RegistrationStatus opensAt={data.registration_opens_at} closesAt={data.registration_closes_at} />
            <a className="btn btn-line btn-lg" href="#details">Explore the event</a>
          </Reveal>
        </div>
      </section>

      <section className="sec" id="details" aria-labelledby="details-h">
        <div className="shell">
          <SectionHead index="01" kicker="The event" title={data.format === 'online' ? 'Build from *anywhere.*' : 'Build with *builders.*'} id="details-h" lede={data.description} />
          <div className="hk-grid">
            <div className="hk-card hk-card-signal"><span className="mono">Dates</span><strong>{dateRange}</strong><p>Find a problem, build a real product and show the world what you made.</p></div>
            <div className="hk-card"><span className="mono">Format</span><strong>{format} / WAT</strong><p>{data.format === 'online' ? 'Join from wherever you build best. Teams, kickoff, mentors and demos happen online.' : 'Build side by side with other builders, mentors and judges.'}</p></div>
            <div className="hk-card"><span className="mono">Prize pool</span><strong>$1,000</strong><p>One open track. Build anything meaningful and make the strongest case for your idea.</p></div>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="track-h">
        <div className="shell">
          <SectionHead index="02" kicker="The challenge" title="Pick a problem *worth solving.*" id="track-h" lede="Pick a problem that matters and make something people can use." />
          <article className="hk-track"><div><span className="mono">01 / Open track</span><h2>{track.name}</h2></div><div><p>{track.description}</p><strong>{track.prize || '$1,000'}</strong></div></article>
        </div>
      </section>

      <section className="fin hk-final" aria-labelledby="hk-final-h">
        <div className="shell">
          <Words as="h2" id="hk-final-h" className="fin-title" text="Ready to *build?*" />
          <Reveal as="p" className="fin-copy">Bring an idea, a skill or just the curiosity to start.</Reveal>
          <Reveal delay={0.2}><Link className="btn btn-signal btn-lg" href="/register">Register for this hackathon <span aria-hidden="true">&rarr;</span></Link></Reveal>
        </div>
      </section>
    </main>
  );
}
