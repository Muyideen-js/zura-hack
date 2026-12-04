'use client';

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Magnetic, Marquee, Reveal, SectionHead, Words } from '../components/site/Motion.jsx';
import Accordion from '../components/site/Accordion.jsx';
import EmailCopy from '../components/site/EmailCopy.jsx';
import { Photo } from '../components/site/photos.jsx';

const WHY = [
  { t: 'Reach builders', photo: 'team', d: 'Put your product in the hands of developers and designers while they decide what to build with.' },
  { t: 'Hire talent', photo: 'mentor', d: "Watch people work under real pressure and meet the ones you'd want on your team." },
  { t: 'Get feedback', photo: 'pair', d: "See how builders use your API or product, and hear what they'd change." },
  { t: 'Grow your brand', photo: 'stage', d: 'Show up as a company that invests in the local tech community, online and in the room.' },
];

const AUDIENCE = [
  { t: 'Developers', photo: 'developer', d: 'Frontend, backend, mobile, AI and web3 engineers, from students to working professionals.' },
  { t: 'Designers', photo: 'whiteboard', d: 'UI, UX and brand designers who shape how products look and feel.' },
  { t: 'Founders', photo: 'founder', d: 'Early-stage founders testing ideas and looking for tools, teammates and support.' },
  { t: 'Students', photo: 'laptops', d: 'Computer science and design students from local universities and polytechnics.' },
  { t: 'Online audience', photo: 'remote', d: 'Everyone following Zura Hack on X and our partner communities before, during and after each event.' },
];

const TIERS = [
  { key: 'headline', label: 'Headline sponsor', title: 'Own the stage', note: 'One spot only', perks: ['"Zura Hack, powered by" naming', 'Top logo placement on site, flyers, stage and posts', 'Opening keynote slot', 'Named main prize', 'Booth or table at the venue', 'Access to every project and hacker who opts in', 'Dedicated posts on @zura_hack'] },
  { key: 'track', label: 'Track sponsor', title: 'Own a track', note: 'One per track', perks: ['Your own track and named prize', 'Workshop or product demo slot', 'Logo on site, flyers and posts', 'Your team judges the track winners', 'Mentors from your team on the floor', 'Shoutout in event recap'] },
  { key: 'community', label: 'Community partner', title: 'Grow with us', note: 'Open to many', perks: ['Logo as a community partner', 'Mentors and judges from your team', 'Shoutouts to your community', 'Mention in our posts and recap', 'Great for hubs, communities and media'] },
];

const MATRIX = [
  ['Logo placement', 'Top, everywhere', 'Site, flyers, posts', 'Community partner'],
  ['Naming', '"Powered by"', null, null],
  ['Stage time', 'Opening keynote', 'Workshop or demo', null],
  ['Named prize', 'Main prize', 'Track prize', null],
  ['Judging', null, 'Your track', 'Judges welcome'],
  ['Mentors', true, true, true],
  ['Booth at the venue', true, null, null],
  ['Meet opted-in hackers', 'Every project', 'Yes', null],
  ['Social', 'Dedicated posts', 'Recap shoutout', 'Posts and recap'],
  ['Availability', 'One spot', 'One per track', 'Open to many'],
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
  ['Email us', "Tell us about your company and what you'd like to support."],
  ['Get the deck', 'We send our sponsorship deck with full details.'],
  ['Quick call', 'We agree on the package that fits your goals.'],
  ['Show up and build', 'Your brand goes live and your team joins us, in the room or on the stream.'],
];

const FAQ = [
  { q: 'Can we sponsor with credits or products instead of cash?', a: 'Yes. Credits, data, food, swag and hardware are all welcome, and in-kind sponsors get logo placement and shoutouts too.' },
  { q: 'Can we sponsor an online edition?', a: 'Yes. Online editions have their own placements: streamed kickoff and workshop slots, logos on the stream and site, and posts to our audience.' },
  { q: 'Can our team mentor or judge?', a: 'Yes. Track sponsors judge their own track, and any sponsor or partner can send mentors.' },
  { q: 'Can we recruit at the event?', a: 'Yes. Headline and track sponsors can connect with hackers who opt in to share their details.' },
  { q: 'Can we run a workshop?', a: "Track and headline sponsors get a workshop or demo slot. It's a great way to get builders using your product on the day." },
  { q: 'Is there a custom package?', a: "Yes. Email us with your goals and budget and we'll build one around them." },
];

const PERKS = ['Keynote slot', 'Named prizes', 'Workshops', 'Demo slots', 'Hiring', 'Mentoring', 'Judging', 'Product feedback', 'Booth at the venue', 'Recap shoutouts'];

function Cell({ v }) {
  if (v === true) return <span className="mx-yes" aria-label="Included">&#9679;</span>;
  if (!v) return <span className="mx-no" aria-label="Not included">&mdash;</span>;
  return <span>{v}</span>;
}

export default function Sponsors() {
  const [why, setWhy] = useState(0);
  const [col, setCol] = useState(-1);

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
          <Reveal now as="p" className="ph-lede sp-lede" delay={0.2}>Zura Hack brings developers, designers and founders together, in the room and online, to build real products. Sponsor and meet them while they build.</Reveal>
          <Reveal now className="row-gap" delay={0.3}>
            <Magnetic><a className="btn btn-signal btn-lg" href="#contact">Become a sponsor <span aria-hidden="true">&rarr;</span></a></Magnetic>
            <a className="btn btn-glass btn-lg" href="#packages">See packages</a>
          </Reveal>
        </div>
        <Marquee className="sp-ticker" items={PERKS} speed={40} />
      </section>

      <section className="sec" aria-labelledby="why-h">
        <div className="shell">
          <SectionHead index="01" kicker="Why sponsor" title="What your team *gets out of it.*" id="why-h" lede="Sponsoring a hackathon is one of the most direct ways to reach people who build with tools like yours." />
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
          <SectionHead index="03" kicker="Packages" title="Ways to *get involved.*" id="pk-h" lede="Every package can be adjusted. Tell us your goals and budget and we'll put something together." />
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

          <Reveal className="mx-wrap">
            <p className="mono mx-label">Compare packages</p>
            <div className="mx" role="table" aria-label="Package comparison" onPointerLeave={() => setCol(-1)}>
              <div className="mx-row mx-head" role="row">
                <span role="columnheader"></span>
                {TIERS.map((t, k) => <span role="columnheader" key={t.key} className={col === k ? 'hl' : ''} onPointerEnter={() => setCol(k)}>{t.label}</span>)}
              </div>
              {MATRIX.map(([label, ...vals]) => (
                <div className="mx-row" role="row" key={label}>
                  <span role="rowheader" className="mono">{label}</span>
                  {vals.map((v, k) => <span role="cell" key={k} className={col === k ? 'hl' : ''} onPointerEnter={() => setCol(k)}><Cell v={v} /></span>)}
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="sec" aria-labelledby="ik-h">
        <div className="shell">
          <SectionHead index="04" kicker="In-kind support" title="Not cash? *That works too.*" id="ik-h" lede="Many of the things that make a great hackathon don't need a cash budget. In-kind sponsors get the same recognition for what they bring." />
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
          <Reveal as="p" className="fin-copy" delay={0.15}>Email us and we&apos;ll send our sponsorship deck and set up a quick call.</Reveal>
          <Reveal delay={0.25}><EmailCopy email="hack@zura.com.ng" subject="Sponsoring Zura Hack" big /></Reveal>
        </div>
      </section>
    </main>
  );
}
