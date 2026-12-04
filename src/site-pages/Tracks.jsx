'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { Reveal, SectionHead, Words } from '../components/site/Motion.jsx';
import { TRACKS, TrackIcon } from '../components/site/tracks.jsx';

const PODIUM = [
  { place: '2', suffix: 'nd', title: 'Runner up', h: 72 },
  { place: '1', suffix: 'st', title: 'Overall winner', h: 100 },
  { place: '3', suffix: 'rd', title: 'Third place', h: 56 },
];

const AWARDS = ['Best in each track', 'Best design', 'Best beginner team', 'Most creative idea', "People's choice"];

const CRITERIA = [
  { k: 'Impact', q: 'Does it matter?', a: 'It solves a real problem for real people, and you can explain who it helps.' },
  { k: 'Execution', q: 'Does it work?', a: 'A working demo beats a perfect slide deck. Show it running live.' },
  { k: 'Design', q: 'Is it easy to use?', a: 'Clear, thoughtful and pleasant to use, even in an early version.' },
  { k: 'Pitch', q: 'Can you tell the story?', a: "Explain the problem, your solution and what you'd build next." },
];

const RULES = [
  ['Teams of 1 to 4 people', 'Build solo or with up to three teammates. You can form teams at the event.'],
  ['Build during the hackathon', "Ideas, sketches and research are fine beforehand, but write your project's code during the event."],
  ['Use any tools you like', 'Open-source libraries, APIs, templates and AI tools are all allowed. Mention the big ones in your submission.'],
  ['One project per team', 'Each team submits one project to one track.'],
  ['Submit before the deadline', "Late submissions can't be judged, so leave time to package your project."],
  ['Demo it', 'Every team demos to the judges. In person you demo live; online, a live demo or a recorded video works.'],
  ['You own what you build', "Your project belongs to your team. Sponsors don't get any rights to it by default."],
  ['Follow the code of conduct', 'Be respectful to everyone, in the room and online.'],
  ["Judges' decisions are final", 'Organisers can disqualify teams that break the rules.'],
];

const CHECKLIST = [
  'Project name and a one-line description',
  'Link to your code repository',
  "The track you're entering",
  'Names of everyone on your team',
  'A short demo video (2 minutes or less)',
  'Screenshots or a live link, if you have one',
];

function Selector() {
  const [i, setI] = useState(0);
  const tabs = useRef([]);
  const t = TRACKS[i];

  // Deep links from the home page: /tracks#fintech opens that track.
  useEffect(() => {
    const pick = () => {
      const idx = TRACKS.findIndex((x) => `#${x.slug}` === window.location.hash);
      if (idx >= 0) {
        setI(idx);
        document.getElementById('tracks')?.scrollIntoView({ block: 'start' });
      }
    };
    pick();
    window.addEventListener('hashchange', pick);
    return () => window.removeEventListener('hashchange', pick);
  }, []);

  function onKey(e) {
    const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + TRACKS.length) % TRACKS.length;
    setI(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="sel">
      <div className="sel-list" role="tablist" aria-label="Tracks" aria-orientation="vertical" onKeyDown={onKey}>
        {TRACKS.map((tr, k) => (
          <button
            key={tr.slug}
            id={`tab-${tr.slug}`}
            ref={(el) => { tabs.current[k] = el; }}
            role="tab"
            type="button"
            aria-selected={i === k}
            aria-controls="track-panel"
            tabIndex={i === k ? 0 : -1}
            onClick={() => setI(k)}
            className="sel-tab"
          >
            <span className="mono">{String(k + 1).padStart(2, '0')}</span>
            <span className="sel-name">{tr.name}</span>
            {i === k && <motion.span layoutId="sel-bar" className="sel-bar" />}
          </button>
        ))}
        <p className="mono sel-hint">&uarr; &darr; to switch</p>
      </div>
      <div className="sel-panel" id="track-panel" role="tabpanel" aria-labelledby={`tab-${t.slug}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={t.slug}
            className="sel-inner"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <span className="sel-ghost" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <TrackIcon slug={t.slug} className="sel-icon" />
            <p className="mono sel-tags">{t.tags}</p>
            <h3>{t.name}</h3>
            <p className="sel-body">{t.body}</p>
            <p className="mono sel-label">Ideas to steal</p>
            <ul className="sel-ideas">
              {t.ideas.map((idea, k) => (
                <motion.li key={idea} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + k * 0.07 }}>
                  <span className="mono">{String.fromCharCode(65 + k)}</span>{idea}
                </motion.li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function Terminal() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -20% 0px' });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView) return undefined;
    if (reduce) { setShown(RULES.length); return undefined; }
    let n = 0;
    const id = setInterval(() => { n += 1; setShown(n); if (n >= RULES.length) clearInterval(id); }, 260);
    return () => clearInterval(id);
  }, [inView, reduce]);

  return (
    <div className="term" ref={ref}>
      <div className="term-bar mono" aria-hidden="true"><i></i><i></i><i></i><span>zura-hack — rules.sh</span></div>
      <ol className="term-body mono">
        <li className="term-cmd" aria-hidden="true"><span className="term-prompt">~/zura-hack $</span> cat rules.txt</li>
        {RULES.map(([title, body], k) => (
          <li key={title} className={`term-line${k < shown ? ' in' : ''}`}>
            <span className="term-k">{String(k + 1).padStart(2, '0')}</span>
            <span>
              <strong>{title}</strong>
              <em># {k === 7 ? <>Be respectful to everyone. Read the <Link href="/code-of-conduct">code of conduct</Link>.</> : body}</em>
            </span>
          </li>
        ))}
        <li className={`term-cmd${shown >= RULES.length ? ' in' : ''}`} aria-hidden="true"><span className="term-prompt">~/zura-hack $</span> <span className="caret"></span></li>
      </ol>
    </div>
  );
}

function Checklist() {
  const [done, setDone] = useState(() => CHECKLIST.map(() => false));
  const count = done.filter(Boolean).length;
  const pct = count / CHECKLIST.length;
  return (
    <div className="ck">
      <div className="ck-meter" aria-hidden="true">
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" className="ck-track" />
          <circle cx="60" cy="60" r="52" className="ck-fill" style={{ strokeDashoffset: 327 * (1 - pct) }} />
        </svg>
        <span><b>{count}</b>/{CHECKLIST.length}</span>
      </div>
      <p className="ck-status mono" aria-live="polite">{count === CHECKLIST.length ? 'Ready to ship.' : 'Tick off what you have ready.'}</p>
      <ul className="ck-list">
        {CHECKLIST.map((item, k) => (
          <li key={item}>
            <label className={done[k] ? 'on' : ''}>
              <input type="checkbox" checked={done[k]} onChange={() => setDone((d) => d.map((v, j) => (j === k ? !v : v)))} />
              <span className="ck-box" aria-hidden="true"></span>
              {item}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Tracks() {
  const [crit, setCrit] = useState(0);

  return (
    <main id="main">
      <section className="ph">
        <div className="shell">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Tracks and rules</span></Reveal>
          <Words now as="h1" className="ph-title" text="Pick your *problem.*" />
          <div className="ph-foot">
            <Reveal now as="p" className="ph-lede" delay={0.2}>Everything you need to know about what to build, how you&apos;ll be judged and how to play fair.</Reveal>
            <Reveal now className="ph-jump mono" delay={0.3}>
              {[['tracks', 'Tracks'], ['prizes', 'Prizes'], ['judging', 'Judging'], ['rules', 'Rules'], ['submit', 'Submitting']].map(([id, l], k) => (
                <a key={id} href={`#${id}`}><span>0{k + 1}</span>{l}</a>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      <section className="sec" id="tracks" aria-labelledby="tr-h">
        <div className="shell">
          <SectionHead index="01" kicker="Tracks" title="Six tracks. *One* entry." id="tr-h" lede="Every project enters one track. Sponsor tracks and their prizes are added before each event. These ideas are only examples; bring your own." />
          <Selector />
        </div>
      </section>

      <section className="sec" id="prizes" aria-labelledby="pr-h">
        <div className="shell">
          <SectionHead index="02" kicker="Prizes" title="Real prizes for *real builds.*" id="pr-h" lede="Prize amounts will be announced as sponsors confirm. Every team that ships a working demo is in the running." />
          <div className="podium">
            {PODIUM.map((p, k) => (
              <div className={`pod pod-${p.place}`} key={p.place}>
                <Reveal className="pod-label" delay={0.3 + k * 0.1}>
                  <span className="pod-place">{p.place}<sup>{p.suffix}</sup></span>
                  <strong>{p.title}</strong>
                  <span className="mono">Announcing soon</span>
                </Reveal>
                <motion.div
                  className="pod-block"
                  style={{ '--h': p.h, originY: 1 }}
                  initial={{ scaleY: 0 }}
                  whileInView={{ scaleY: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, ease: [0.76, 0, 0.24, 1], delay: k * 0.12 }}
                ></motion.div>
              </div>
            ))}
          </div>
          <p className="mono stickers-label">Special awards</p>
          <ul className="stickers">
            {AWARDS.map((a, k) => (
              <motion.li
                key={a}
                className={`sticker sticker-${k % 3}`}
                initial={{ scale: 0, rotate: -40 }}
                whileInView={{ scale: 1, rotate: [-8, 6, -4, 7, -6][k] }}
                viewport={{ once: true }}
                transition={{ type: 'spring', stiffness: 260, damping: 16, delay: k * 0.08 }}
                whileHover={{ scale: 1.08, rotate: 0 }}
              >
                {a}
              </motion.li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec" id="judging" aria-labelledby="jd-h">
        <div className="shell">
          <SectionHead index="03" kicker="Judging" title="Four questions. *Same* for everyone." id="jd-h" lede="Judges score every project on the same four things. You don't need the most complex project to win." />
          <div className="hacc">
            {CRITERIA.map((c, k) => (
              <button
                type="button"
                key={c.k}
                className={`hacc-item${crit === k ? ' open' : ''}`}
                aria-expanded={crit === k}
                onClick={() => setCrit(k)}
                onPointerEnter={() => setCrit(k)}
              >
                <span className="hacc-n">0{k + 1}</span>
                <span className="hacc-k mono">{c.k}</span>
                <span className="hacc-body">
                  <strong>{c.q}</strong>
                  <span>{c.a}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="sec" id="rules" aria-labelledby="ru-h">
        <div className="shell split">
          <SectionHead index="04" kicker="Rules" title="Play fair, *build boldly.*" id="ru-h" lede="These keep the competition fair for every team. Organisers may update them before the event." align="stack" />
          <Terminal />
        </div>
      </section>

      <section className="sec" id="submit" aria-labelledby="su-h">
        <div className="shell split">
          <div>
            <SectionHead index="05" kicker="Submitting" title="What to *hand in.*" id="su-h" lede="Have these ready before the deadline. Full submission steps are shared at kickoff." align="stack" />
            <Reveal delay={0.2}><Link href="/register" className="btn btn-signal">Join the waitlist <span aria-hidden="true">&rarr;</span></Link></Reveal>
          </div>
          <Checklist />
        </div>
      </section>
    </main>
  );
}
