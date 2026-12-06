'use client';

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Magnetic, Marquee, Reveal, SectionHead, Words } from '../components/site/Motion.jsx';
import Accordion from '../components/site/Accordion.jsx';
import EmailCopy from '../components/site/EmailCopy.jsx';
import { Photo } from '../components/site/photos.jsx';

const WHY = [
  { t: 'Reach builders', photo: 'team', d: "Get your product into builders' hands." },
  { t: 'Hire talent', photo: 'mentor', d: "Meet people you'd want to hire." },
  { t: 'Get feedback', photo: 'pair', d: "See how builders use your product." },
  { t: 'Grow your brand', photo: 'stage', d: 'Be known for backing local tech.' },
];

const AUDIENCE = [
  { t: 'Developers', photo: 'developer', d: 'Frontend, backend, mobile, AI and web3.' },
  { t: 'Designers', photo: 'whiteboard', d: 'UI, UX and brand.' },
  { t: 'Founders', photo: 'founder', d: 'Early-stage and testing ideas.' },
  { t: 'Students', photo: 'laptops', d: 'From local universities and polytechnics.' },
  { t: 'Online audience', photo: 'remote', d: 'Our followers and partner communities.' },
];

const TIERS = [
  { key: 'headline', label: 'Headline sponsor', title: 'Own the stage', note: 'One spot only', perks: ['"Zura Hack, powered by" naming', 'Top logo placement on site, flyers, stage and posts', 'Opening keynote slot', 'Named main prize', 'Booth or table at the venue', 'Access to every project and hacker who opts in', 'Dedicated posts on @zura_hack'] },
  { key: 'track', label: 'Track sponsor', title: 'Own a track', note: 'One per track', perks: ['Your own track and named prize', 'Workshop or product demo slot', 'Logo on site, flyers and posts', 'Your team judges the track winners', 'Mentors from your team on the floor', 'Shoutout in event recap'] },
  { key: 'community', label: 'Community partner', title: 'Grow with us', note: 'Open to many', perks: ['Logo as a community partner', 'Mentors and judges from your team', 'Shoutouts to your community', 'Mention in our posts and recap', 'Great for hubs, communities and media'] },
];

const INKIND = [
  ['Venue', <path key="a" d="M3 21h18M5 21V8l7-5 7 5v13M10 21v-6h4v6" />],
  ['Food and drinks', <path key="a" d="M4 11h16M5 11a7 7 0 0 1 14 0M6 15h12l-1 5H7Z" />],
  ['Internet and data', <path key="a" d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01" />],
  ['Product credits', <path key="a" d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM7 12h.01M11 12h6" />],
  ['Swag and prizes', <path key="a" d="M20 12v9H4v-9M2 7h20v5H2ZM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7ZM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z" />],
  ['Hardware', <path key="a" d="M5.5 5h13A1.5 1.5 0 0 1 20 6.5V16H4V6.5A1.5 1.5 0 0 1 5.5 5ZM2 19h20" />],
  ['Media coverage', <path key="a" d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1ZM16 9a3 3 0 0 1 0 6" />],
  ['Streaming and tools', <path key="a" d="M3 5h18v12H3ZM8 21h8M12 17v4M10 9l4 2-4 2Z" />],
];

const STEPS = [
  ['Email us', "Tell us what you want to support."],
  ['Get the deck', 'We send the full details.'],
  ['Quick call', 'We agree on a package.'],
  ['Show up and build', 'Your brand goes live.'],
];

const FAQ = [
  { q: 'Can we sponsor with credits or products instead of cash?', a: 'Yes. Credits, data, food, swag and hardware all count.' },
  { q: 'Can we sponsor an online edition?', a: 'Yes. Online events include stream and workshop slots.' },
  { q: 'Can our team mentor or judge?', a: 'Yes. Track sponsors judge their track; any partner can mentor.' },
  { q: 'Can we recruit at the event?', a: 'Yes. Headline and track sponsors meet hackers who opt in.' },
  { q: 'Can we run a workshop?', a: "Yes, with a track or headline package." },
  { q: 'Is there a custom package?', a: "Yes. Send us your goals and budget." },
];

const PERKS = ['Keynote slot', 'Named prizes', 'Workshops', 'Demo slots', 'Hiring', 'Mentoring', 'Judging', 'Product feedback', 'Booth at the venue', 'Recap shoutouts'];

export default function Sponsors() {
  const [why, setWhy] = useState(0);

  return (
    <main id="main">
      <section className="sp-hero">
        <div className="sp-bg" aria-hidden="true">
          <Photo name="team" sizes="100vw" eager />
        </div>
        <div className="sp-shade" aria-hidden="true"></div>
        <div className="shell sp-hero-copy">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Sponsors</span></Reveal>
          <Words now as="h1" className="ph-title sp-title" text="Back the *builders.*" />
          <Reveal now as="p" className="ph-lede sp-lede" delay={0.2}>Meet developers, designers and founders while they build.</Reveal>
          <Reveal now className="row-gap" delay={0.3}>
            <Magnetic><a className="btn btn-signal btn-lg" href="#contact">Become a sponsor <span aria-hidden="true">&rarr;</span></a></Magnetic>
            <a className="btn btn-glass btn-lg" href="#packages">See packages</a>
          </Reveal>
        </div>
        <Marquee className="sp-ticker" items={PERKS} speed={40} />
      </section>

      <section className="sec" aria-labelledby="why-h">
        <div className="shell">
          <SectionHead index="01" kicker="Why sponsor" title="What your team *gets out of it.*" id="why-h" />
          <div className="why-wrap">
          <ol className="why">
            {WHY.map((w, k) => (
              <li key={w.t} className={why === k ? 'open' : ''} onPointerEnter={() => setWhy(k)}>
                <button type="button" aria-expanded={why === k} onClick={() => setWhy(k)}>
                  <span className="mono">0{k + 1}</span>
                  <span className="why-t">{w.t}</span>
                  <span className="why-d">{w.d}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="why-frame" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={why} className="why-shot" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}>
                <Photo name={WHY[why].photo} sizes="(max-width: 900px) 100vw, 35vw" />
              </motion.div>
            </AnimatePresence>
            <span className="why-tag mono">0{why + 1} / {WHY[why].t}</span>
          </div>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="aud-h">
        <div className="shell">
          <SectionHead index="02" kicker="Who you'll reach" title="The people building *what comes next.*" id="aud-h" />
          <div className="aud">
            {AUDIENCE.map((a, k) => (
              <Reveal className={`aud-card aud-${k}`} key={a.t} delay={k * 0.06}>
                <div className="aud-media"><Photo name={a.photo} sizes="(max-width: 900px) 100vw, 33vw" /></div>
                <h3>{a.t}</h3>
                <p>{a.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="sec" id="packages" aria-labelledby="pk-h">
        <div className="shell">
          <SectionHead index="03" kicker="Packages" title="Ways to *get involved.*" id="pk-h" lede="Every package can be adjusted." />
          <div className="tiers">
            {TIERS.map((t, k) => (
              <motion.article
                key={t.key}
                className={`tier tier-${t.key}`}
                initial={{ opacity: 0, y: 60, rotateX: 18 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, margin: '0px 0px -10% 0px' }}
                transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1], delay: k * 0.1 }}
              >
                <div className="tier-top mono"><span>{t.label}</span><span className="tier-note">{t.note}</span></div>
                <h3>{t.title}</h3>
                <ul className="ticks">{t.perks.map((p) => <li key={p}>{p}</li>)}</ul>
                <a className="tier-cta mono" href={`mailto:hack@zura.com.ng?subject=${encodeURIComponent(`${t.label}: Zura Hack`)}`}>Ask about this <span aria-hidden="true">&rarr;</span></a>
              </motion.article>
            ))}
          </div>

        </div>
      </section>

      <section className="sec" aria-labelledby="ik-h">
        <div className="shell">
          <SectionHead index="04" kicker="In-kind support" title="Not cash? *That works too.*" id="ik-h" lede="In-kind sponsors get the same recognition." />
          <ul className="ik">
            {INKIND.map(([label, path], k) => (
              <Reveal as="li" key={label} delay={k * 0.04}>
                <svg viewBox="0 0 24 24" aria-hidden="true">{path}</svg>
                <span>{label}</span>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec" aria-labelledby="pr-h">
        <div className="shell">
          <SectionHead index="05" kicker="How it works" title="From first email to *event day.*" id="pr-h" />
          <ol className="proc">
            {STEPS.map(([t, d], k) => (
              <Fragment key={t}>
                <Reveal as="li" delay={k * 0.12}>
                  <span className="proc-n">{k + 1}</span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </Reveal>
              </Fragment>
            ))}
          </ol>
        </div>
      </section>

      <section className="sec" aria-labelledby="sfaq-h">
        <div className="shell faq-grid">
          <SectionHead index="06" kicker="Sponsor FAQ" title="Common *questions.*" id="sfaq-h" align="stack" />
          <Accordion items={FAQ} />
        </div>
      </section>

      <section className="fin" id="contact" aria-labelledby="ct-h">
        <div className="shell">
          <Words as="h2" id="ct-h" className="fin-title" text="Let's *talk.*" />
          <Reveal as="p" className="fin-copy" delay={0.15}>Email us for the sponsorship deck.</Reveal>
          <Reveal delay={0.25}><EmailCopy email="hack@zura.com.ng" subject="Sponsoring Zura Hack" big /></Reveal>
        </div>
      </section>
    </main>
  );
}
