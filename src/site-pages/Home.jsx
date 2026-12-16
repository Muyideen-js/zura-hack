'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Magnetic, Marquee, Reveal, SectionHead, Words } from '../components/site/Motion.jsx';
import Accordion from '../components/site/Accordion.jsx';
import { TRACKS, TrackIcon } from '../components/site/tracks.jsx';
import { Photo } from '../components/site/photos.jsx';

const ParticleField = dynamic(() => import('../components/landing/ParticleField.jsx'), { ssr: false });

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

const FORMATS = {
  'in-person': { label: 'In the room', line: 'Build side by side. Demo on stage.' },
  online: { label: 'From anywhere', line: 'Build from anywhere. Demo on the stream.' },
};

const WHO = [
  { role: 'Developers', photo: 'developer', body: 'Bring your stack. Ship something people use.', chips: ['Frontend', 'Backend', 'Mobile', 'AI', 'Web3'] },
  { role: 'Designers', photo: 'designer', body: 'Watch your designs become a working product.', chips: ['UI', 'UX', 'Brand', 'Motion'] },
  { role: 'Founders', photo: 'founder', body: 'Test an idea fast and find your next teammate.', chips: ['Ideas', 'Pitching', 'Product', 'Teams'] },
];

const JOURNEY = [
  { title: 'Register', photo: 'laptops', body: "Pick an event and save your spot.", room: 'Pick a format', online: 'Or sign up for both' },
  { title: 'Form a team', photo: 'team', body: 'Come with friends or get matched.', room: 'Meet at the venue', online: 'Match in the community' },
  { title: 'Kickoff', photo: 'crowd', body: 'Meet mentors and get the tracks and rules.', room: 'On stage', online: 'On the stream' },
  { title: 'Build', photo: 'hacking', body: 'Heads down. Mentors help you get unstuck.', room: 'Mentors at your table', online: 'Mentors on call' },
  { title: 'Demo and judging', photo: 'founder', body: 'Show the judges what works.', room: 'Live on stage', online: 'Demo video on X' },
  { title: 'Awards', photo: 'stage', body: 'Winners announced. Prizes go out.', room: 'In the room', online: 'Streamed to everyone' },
];

const FAQ = [
  { q: 'Is Zura Hack in person or online?', a: 'Both. Each event lists its format.' },
  { q: 'Who can join?', a: 'Developers, designers, founders and students. Beginners welcome.' },
  { q: 'Do I need a team?', a: "No. Come solo and we'll help you find teammates." },
  { q: 'How do online hackathons work?', a: 'Build from anywhere. Kickoff is streamed, mentors are on call and you submit a live or recorded demo.' },
  { q: "I'm a beginner. Should I still come?", a: 'Yes. Mentors help, and mixed teams are a fast way to learn.' },
  { q: 'Can I start building before the event?', a: 'Bring ideas and sketches, but write the code during the event.' },
  { q: 'When and where is it?', a: "Check the Hackathons page. Beta Edition runs online, 7–20 Dec 2026." },
  { q: 'How can my company get involved?', a: 'Email hack@zura.com.ng or see the Sponsors page.' },
];

const MANIFESTO = 'Most good ideas never leave the *group chat.* Zura Hack is where they *finally* get built.';

/* ---------------- hero ---------------- */

function Hero() {
  const [mode, setMode] = useState('in-person');
  const [touched, setTouched] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (touched || reduce) return undefined;
    const id = setInterval(() => setMode((m) => (m === 'online' ? 'in-person' : 'online')), 5200);
    return () => clearInterval(id);
  }, [touched, reduce]);

  return (
    <section className="hh" aria-label="Zura Hack">
      <ParticleField mode={mode} className="hh-canvas" />
      <div className="hh-vignette" aria-hidden="true"></div>
      <div className="shell hh-inner">

        <div className="hh-main">
          <Reveal now as="p" className="hh-kicker mono" delay={0.3}><span>Zura Hack</span> · Hackathons in Nigeria</Reveal>
          <Words now as="h1" className="hh-title" delay={0.45} stagger={0.06} text="Build real products, *in the room or online.*" />
          <Reveal now as="p" className="hh-sub" delay={0.9}>Hackathons for developers, designers and founders.</Reveal>
        </div>

        <div className="hh-bottom">
          <Reveal now className="hh-format" delay={1.1}>
            <div className="toggle" role="group" aria-label="Hackathon format">
              {Object.entries(FORMATS).map(([key, f]) => (
                <button key={key} type="button" aria-pressed={mode === key} onClick={() => { setTouched(true); setMode(key); }}>
                  {mode === key && <motion.span layoutId="toggle-pill" className="toggle-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <span className="toggle-label">{f.label}</span>
                </button>
              ))}
            </div>
            <div className="hh-line" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={mode}
                  initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }}
                  transition={{ duration: 0.35 }}
                >
                  {FORMATS[mode].line}
                </motion.p>
              </AnimatePresence>
            </div>
          </Reveal>
          <Reveal now className="hh-cta" delay={1.25}>
            <Magnetic>
              <Link href="/hackathon" className="btn btn-signal" data-cursor="Go">Join a hackathon <span aria-hidden="true">&rarr;</span></Link>
            </Magnetic>
            <Link href="/sponsors" className="btn btn-line">Partner with us</Link>
          </Reveal>
          <Reveal now className="hh-scroll mono" delay={1.4}>
            <span>Scroll</span><i aria-hidden="true"></i>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ---------------- manifesto ---------------- */

function Manifesto() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(el.querySelectorAll('.mf-word'), { opacity: 0.12 }, {
        opacity: 1, stagger: 0.08, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 75%', end: 'bottom 40%', scrub: true },
      });
    }, el);
    return () => ctx.revert();
  }, []);

  let italic = false;
  const words = [];
  MANIFESTO.split(/(\*)/).forEach((chunk) => {
    if (chunk === '*') { italic = !italic; return; }
    chunk.split(/\s+/).filter(Boolean).forEach((w) => words.push({ w, italic }));
  });

  return (
    <section className="sec mf" id="about" aria-labelledby="mf-h">
      <div className="shell">
        <p className="mono mf-kicker">[01] &nbsp;Why we exist</p>
        <h2 id="mf-h" ref={ref} className="mf-text" aria-label={MANIFESTO.replace(/\*/g, '')}>
          {words.map(({ w, italic: it }, i) => (
            <span key={i} className={`mf-word${it ? ' serif' : ''}`} aria-hidden="true">{w} </span>
          ))}
        </h2>
        <div className="mf-pillars">
          {[['Build', 'Turn an idea into a working product.'], ['Learn', 'Pick up skills from mentors and teammates.'], ['Connect', "Meet the people you'll build with next."]].map(([t, d], i) => (
            <Reveal className="mf-pillar" key={t} delay={i * 0.1}>
              <span className="mono">0{i + 1}</span>
              <strong>{t}</strong>
              <p>{d}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- formats ---------------- */

function Strip() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const shifts = [useTransform(scrollYProgress, [0, 1], [60, -60]), useTransform(scrollYProgress, [0, 1], [-30, 50]), useTransform(scrollYProgress, [0, 1], [90, -90]), useTransform(scrollYProgress, [0, 1], [10, -40])];
  const shots = [['team', 'Team up'], ['hacking', 'Heads down'], ['pair', 'Get unstuck'], ['crowd', 'Demo day']];
  return (
    <div className="strip" ref={ref}>
      {shots.map(([name, label], i) => (
        <motion.figure key={name} className={`strip-item strip-${i}`} style={reduce ? undefined : { y: shifts[i] }}>
          <Photo name={name} sizes="(max-width: 900px) 50vw, 25vw" />
          <figcaption className="mono">0{i + 1} / {label}</figcaption>
        </motion.figure>
      ))}
    </div>
  );
}

function Formats() {
  const [active, setActive] = useState(null);
  const panels = [
    {
      key: 'room', n: '01', tag: 'In-person', title: 'In the room',
      body: "Build with your team, grab a mentor and demo on stage.",
      list: ['Mentors on the floor', 'Workshops and talks at the venue', 'Food, power and wifi sorted', 'Live demos on stage'],
    },
    {
      key: 'online', n: '02', tag: 'Online', title: 'From anywhere',
      body: "Join from your city and ship on your own setup.",
      list: ['Mentor office hours on call', 'Kickoff and workshops streamed live', 'Team matching in the community', 'Post your demo on X with #zurahack'],
    },
  ];
  return (
    <section className="sec" id="formats" aria-labelledby="formats-h">
      <div className="shell">
        <SectionHead index="02" kicker="Formats" title="Two ways in. *Same bar.*" id="formats-h" />
        <div className="fmt" onPointerLeave={() => setActive(null)}>
          {panels.map((p) => (
            <article
              key={p.key}
              className={`fmt-panel fmt-${p.key}${active === p.key ? ' is-active' : ''}${active && active !== p.key ? ' is-dim' : ''}`}
              onPointerEnter={() => setActive(p.key)}
              onFocus={() => setActive(p.key)}
              tabIndex={0}
            >
              <div className="fmt-media"><Photo name={p.key} sizes="(max-width: 900px) 100vw, 60vw" /></div>
              <div className="fmt-top mono"><span>{p.n}</span><span>{p.tag}</span></div>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
              <ul className="ticks">{p.list.map((l) => <li key={l}>{l}</li>)}</ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- who (stacking cards) ---------------- */

function Who() {
  return (
    <section className="sec" id="who" aria-labelledby="who-h">
      <div className="shell">
        <SectionHead index="03" kicker="Who it's for" title="Builders of *every* kind." id="who-h" />
        <div className="stack">
          {WHO.map((w, i) => (
            <article className={`stack-card stack-${i}`} key={w.role} style={{ '--i': i }}>
              <span className="stack-n">0{i + 1}</span>
              <div className="stack-body">
                <h3>{w.role}</h3>
                <p>{w.body}</p>
                <ul className="pills mono">{w.chips.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
              <div className="stack-media"><Photo name={w.photo} sizes="(max-width: 900px) 100vw, 40vw" /></div>
            </article>
          ))}
        </div>
        <Reveal as="p" className="note mono">Beginners welcome. No team? We'll match you.</Reveal>
      </div>
    </section>
  );
}

/* ---------------- tracks (cursor preview) ---------------- */

function TracksList() {
  const [hover, setHover] = useState(-1);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 26 });
  const sy = useSpring(y, { stiffness: 260, damping: 26 });
  const listRef = useRef(null);

  function move(e) {
    const r = listRef.current.getBoundingClientRect();
    x.set(e.clientX - r.left);
    y.set(e.clientY - r.top);
  }

  return (
    <section className="sec" id="tracks" aria-labelledby="tracks-h">
      <div className="shell">
        <SectionHead index="04" kicker="Tracks" title="Pick a problem *worth solving.*" id="tracks-h" />
        <div className="tl" ref={listRef} onPointerMove={move} onPointerLeave={() => setHover(-1)}>
          <ol>
            {TRACKS.map((t, i) => (
              <li key={t.slug} onPointerEnter={() => setHover(i)}>
                <Link href={`/tracks#${t.slug}`} className="tl-row" data-cursor="Open">
                  <span className="tl-n mono">{String(i + 1).padStart(2, '0')}</span>
                  <span className="tl-name">{t.name}</span>
                  <span className="tl-tags mono">{t.tags}</span>
                  <span className="tl-arrow" aria-hidden="true">&#8599;</span>
                </Link>
                <p className="tl-body">{t.body}</p>
              </li>
            ))}
          </ol>
          <motion.div className={`tl-preview${hover >= 0 ? ' on' : ''}`} style={{ x: sx, y: sy }} aria-hidden="true">
            <AnimatePresence mode="popLayout">
              {hover >= 0 && (
                <motion.div
                  key={hover}
                  className="tl-card"
                  initial={{ opacity: 0, scale: 0.9, rotate: -4 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.9, rotate: 4 }}
                  transition={{ duration: 0.25 }}
                >
                  <TrackIcon slug={TRACKS[hover].slug} />
                  <p>{TRACKS[hover].body}</p>
                  <span className="mono">{TRACKS[hover].tags}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
        <Reveal><Link className="link-arrow mono" href="/tracks">See tracks, prizes and rules <span aria-hidden="true">&rarr;</span></Link></Reveal>
      </div>
    </section>
  );
}

/* ---------------- journey (pinned, scroll-driven story) ---------------- */

const pad = (n) => String(n).padStart(2, '0');

function Journey() {
  const sectionRef = useRef(null);
  const stRef = useRef(null);
  const [active, setActive] = useState(0);
  const local = useMotionValue(0); // how far through the current step, 0..1
  const step = JOURNEY[active];

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const st = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: () => `+=${window.innerHeight * 3.6}`,
        pin: true,
        onUpdate: (self) => {
          const pos = self.progress * JOURNEY.length;
          const i = Math.min(JOURNEY.length - 1, Math.floor(pos));
          setActive(i);
          local.set(Math.min(1, pos - i));
        },
      });
      stRef.current = st;
      return () => { stRef.current = null; };
    });
    return () => mm.revert();
  }, []);

  // When pinned, jumping to a step scrolls to its slice of the pin; otherwise it just switches.
  function go(i) {
    const st = stRef.current;
    if (st) window.scrollTo({ top: st.start + (st.end - st.start) * ((i + 0.5) / JOURNEY.length), behavior: 'smooth' });
    else { setActive(i); local.set(1); }
  }

  return (
    <section className="jr" id="how" aria-labelledby="how-h" ref={sectionRef}>
      <div className="shell jr-inner">
        <div className="jr-head">
          <div>
            <p className="mono jr-kicker"><span>[05]</span> How it works</p>
            <Words as="h2" id="how-h" className="jr-title" text="From idea to *demo.*" />
          </div>
          <p className="jr-note">The same six steps, whichever format you pick.</p>
        </div>

        <div className="jr-stage">
          <div className="jr-copy" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 36 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -36 }}
                transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
              >
                <p className="jr-count mono"><b>{pad(active + 1)}</b> / {pad(JOURNEY.length)}</p>
                <h3>{step.title}</h3>
                <p className="jr-body">{step.body}</p>
                <dl className="jr-modes">
                  <div><dt className="mono"><i aria-hidden="true"></i>In-person</dt><dd>{step.room}</dd></div>
                  <div><dt className="mono"><i aria-hidden="true"></i>Online</dt><dd>{step.online}</dd></div>
                </dl>
              </motion.div>
            </AnimatePresence>
            <div className="jr-arrows">
              <button type="button" className="jr-arrow" onClick={() => go(Math.max(0, active - 1))} disabled={active === 0} aria-label="Previous step">&larr;</button>
              <button type="button" className="jr-arrow" onClick={() => go(Math.min(JOURNEY.length - 1, active + 1))} disabled={active === JOURNEY.length - 1} aria-label="Next step">&rarr;</button>
            </div>
          </div>

          <div className="jr-media">
            {JOURNEY.map((st, i) => (
              <motion.div
                key={st.title}
                className="jr-shot"
                style={{ zIndex: i }}
                initial={false}
                animate={{ clipPath: i <= active ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)', scale: i === active ? 1 : 1.08 }}
                transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
                aria-hidden={i !== active}
              >
                <Photo name={st.photo} sizes="(max-width: 900px) 100vw, 55vw" />
              </motion.div>
            ))}
          </div>
        </div>

        <ol className="jr-rail">
          {JOURNEY.map((st, i) => (
            <li key={st.title}>
              <button type="button" className={`jr-seg${i === active ? ' now' : ''}${i < active ? ' done' : ''}`} aria-current={i === active ? 'step' : undefined} onClick={() => go(i)}>
                <span className="jr-track" aria-hidden="true">
                  <motion.span className="jr-fill" style={{ scaleX: i < active ? 1 : i === active ? local : 0 }} />
                </span>
                <span className="jr-seg-text">
                  <span className="mono">{pad(i + 1)}</span>
                  <span className="jr-label">{st.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------- bento ---------------- */

function Bento() {
  return (
    <section className="sec" aria-labelledby="get-h">
      <div className="shell">
        <SectionHead index="06" kicker="What you get" title="Build, learn, win, *connect.*" id="get-h" />
        <div className="bento">
          <Reveal className="bt bt-chat">
            <div className="bt-head mono"><span>Mentors on hand</span><span>&#9679; live</span></div>
            <div className="chat" aria-hidden="true">
              <p className="msg me">Our auth keeps failing on deploy 😩</p>
              <p className="msg them">Check your callback URL. Pull up a chair, let's look.</p>
              <p className="msg me">That was it. Shipping.</p>
              <p className="msg them typing"><i></i><i></i><i></i></p>
            </div>
            <p className="bt-copy">Mentors help you get unstuck.</p>
          </Reveal>
          <Reveal className="bt bt-eq" delay={0.08}>
            <Photo name="crowd" className="bt-bg" sizes="(max-width: 900px) 100vw, 25vw" />
            <div className="eq" aria-hidden="true">{Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ '--k': i }}></i>)}</div>
            <h3>Workshops and talks</h3>
            <p>Short sessions on tools you can use right away.</p>
          </Reveal>
          <Reveal className="bt bt-prize" delay={0.16}>
            <svg className="badge-spin" viewBox="0 0 200 200" aria-hidden="true">
              <defs><path id="circ" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" /></defs>
              <text><textPath href="#circ">REAL PRIZES &#8226; REAL BUILDS &#8226; REAL PRIZES &#8226; REAL BUILDS &#8226;</textPath></text>
            </svg>
            <span className="badge-core" aria-hidden="true">&#9733;</span>
            <h3>Real prizes</h3>
            <p>$500 for first, $300 for second and $200 for third, plus special awards.</p>
          </Reveal>
          <Reveal className="bt bt-net" delay={0.08}>
            <svg viewBox="0 0 300 140" aria-hidden="true" className="net">
              {[[30, 40], [90, 100], [150, 30], [210, 90], [270, 45], [120, 70], [240, 125], [60, 120]].map(([cx, cy], i, arr) => (
                <g key={i}>
                  {arr.slice(i + 1, i + 3).map(([x2, y2], j) => <line key={j} x1={cx} y1={cy} x2={x2} y2={y2} />)}
                  <circle cx={cx} cy={cy} r="4" style={{ '--k': i }} />
                </g>
              ))}
            </svg>
            <h3>A community that stays</h3>
            <p>Meet the people you&apos;ll build with next.</p>
          </Reveal>
          <Reveal className="bt bt-signal" delay={0.16}>
            <span className="bt-big">0&rarr;1</span>
            <h3>Beginners welcome</h3>
            <p>Mixed teams are one of the fastest ways to learn.</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ---------------- judging ---------------- */

export default function Home() {
  return (
    <main id="main">
      <Hero />

      <div className="tapes" aria-hidden="true">
        <Marquee className="tape tape-a" items={['In the room', 'Online', 'Build', 'Ship', 'Demo', 'Win']} speed={30} />
        <Marquee className="tape tape-b" reverse items={['AI and agents', 'Fintech and payments', 'Social impact', 'Two weeks', 'Online', '$1,000 in prizes']} speed={36} />
      </div>

      <Manifesto />
      <section className="strip-sec" aria-label="Moments from a hackathon">
        <div className="shell"><Strip /></div>
      </section>
      <Formats />
      <Who />
      <TracksList />
      <Journey />
      <Bento />

      <section className="sec" aria-labelledby="sp-h">
        <div className="shell">
          <SectionHead index="07" kicker="Sponsors and partners" title="Back the *builders.*" id="sp-h" />
          <Reveal className="first">
            <div className="first-copy">
              <p className="mono first-k"><i aria-hidden="true"></i>Partnerships open</p>
              <h3>Be one of our first partners.</h3>
              <p>Early partners help shape the tracks and prizes.</p>
              <div className="row-gap">
                <Link href="/sponsors" className="btn btn-signal">See sponsor packages <span aria-hidden="true">&rarr;</span></Link>
                <a href="mailto:hack@zura.com.ng?subject=Partnering%20with%20Zura%20Hack" className="btn btn-line">hack@zura.com.ng</a>
              </div>
            </div>
            <ul className="first-tiers">
              {[['Headline sponsor', 'Own the stage'], ['Track sponsor', 'Own a track'], ['Community partner', 'Grow with us']].map(([k, t], i) => (
                <li key={k}>
                  <span className="mono">0{i + 1} &middot; {k}</span>
                  <strong>{t}</strong>
                  <span className="first-arrow" aria-hidden="true">&#8599;</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="sec" id="faq" aria-labelledby="faq-h">
        <div className="shell faq-grid">
          <SectionHead index="08" kicker="FAQ" title="Questions, *answered.*" id="faq-h" lede="More questions? hack@zura.com.ng" align="stack" />
          <Accordion items={FAQ} />
        </div>
      </section>

      <section className="fin" aria-labelledby="fin-h">
        <div className="shell">
          <Words as="h2" id="fin-h" className="fin-title" text="Ready to *build?*" />
          <Reveal as="p" className="fin-copy" delay={0.2}>Spots are limited. Register early.</Reveal>
          <Reveal className="fin-actions" delay={0.3}>
            <Magnetic strength={0.45}>
              <Link href="/hackathon" className="orb" data-cursor="Join">
                <span>Join<br />now</span>
              </Link>
            </Magnetic>
            <a className="btn btn-line" href="https://x.com/zura_hack" target="_blank" rel="noopener">Follow @zura_hack</a>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
