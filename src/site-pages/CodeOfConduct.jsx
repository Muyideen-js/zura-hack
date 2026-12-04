'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useSpring } from 'framer-motion';
import { Reveal, Words } from '../components/site/Motion.jsx';
import EmailCopy from '../components/site/EmailCopy.jsx';

const CHAPTERS = [
  ['pledge', 'Our pledge'],
  ['expected', 'Expected behaviour'],
  ['unacceptable', 'Unacceptable behaviour'],
  ['scope', 'Where this applies'],
  ['reporting', 'Reporting'],
  ['consequences', 'Consequences'],
  ['contact', 'Contact'],
];

const DO = [
  'Be kind and patient, especially with beginners.',
  "Respect people's time, space, ideas and work.",
  "Give credit where it's due and don't pass off others' work as your own.",
  'Disagree respectfully. Critique ideas, not people.',
  'Look out for each other. If someone seems uncomfortable, check in or tell an organiser.',
  "Follow the venue's rules and the instructions of organisers and volunteers.",
];

const DONT = [
  'Harassment, intimidation or bullying of any kind, in person or online.',
  "Offensive comments or jokes about anyone's identity, body or background.",
  'Unwelcome physical contact or sexual attention.',
  'Photographing or recording people who have asked not to be recorded.',
  "Disrupting talks, demos, judging or other people's work.",
  "Stealing, damaging or tampering with other people's belongings or projects.",
  'Building or showing projects that are hateful, sexual, harmful or illegal.',
  'Drinking or using substances in a way that puts yourself or others at risk.',
];

const SCOPE = ['At the venue', 'At side events', 'In group chats and online spaces', 'Between participants, anywhere'];

function Chapter({ id, n, title, children }) {
  return (
    <section className="ch" id={id} aria-labelledby={`${id}-h`}>
      <span className="ch-n" aria-hidden="true">{String(n).padStart(2, '0')}</span>
      <Words as="h2" id={`${id}-h`} className="ch-title" text={title} />
      <Reveal className="ch-body" delay={0.1}>{children}</Reveal>
    </section>
  );
}

export default function CodeOfConduct() {
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  const [active, setActive] = useState('pledge');

  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    CHAPTERS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);

  return (
    <main id="main">
      <motion.div className="read-bar" style={{ scaleX: progress }} aria-hidden="true" />

      <section className="ph coc-hero">
        <div className="shell">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Code of conduct</span></Reveal>
          <Words now as="h1" className="ph-title" text="Zura Hack is for *everyone.*" />
          <div className="ph-foot">
            <Reveal now as="p" className="ph-lede" delay={0.2}>This is how we expect people to treat each other at the event, online and everywhere in between.</Reveal>
            <Reveal now className="coc-meta mono" delay={0.3}><span>7 chapters</span><span>Short read</span><span>Updated Nov 2026</span></Reveal>
          </div>
        </div>
      </section>

      <div className="shell coc">
        <nav className="coc-nav mono" aria-label="Chapters">
          <p>Chapters</p>
          <ol>
            {CHAPTERS.map(([id, label], k) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={active === id ? 'true' : undefined}>
                  <span>{String(k + 1).padStart(2, '0')}</span>{label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="coc-body">
          <Chapter id="pledge" n={1} title="Our *pledge.*">
            <blockquote className="pull">A safe, welcoming and harassment-free experience for <em>everyone.</em></blockquote>
            <p>We want Zura Hack to be that for everyone, whatever their gender, age, religion, ethnicity, disability, appearance, background, experience level or choice of tools.</p>
            <p>Everyone taking part agrees to this code: hackers, mentors, judges, sponsors, volunteers, speakers and organisers.</p>
          </Chapter>

          <Chapter id="expected" n={2} title="Expected *behaviour.*">
            <ul className="board board-do">
              {DO.map((d) => <li key={d}><span className="board-mark" aria-hidden="true">&#10003;</span>{d}</li>)}
            </ul>
          </Chapter>

          <Chapter id="unacceptable" n={3} title="Unacceptable *behaviour.*">
            <ul className="board board-dont">
              {DONT.map((d) => <li key={d}><span className="board-mark" aria-hidden="true">&#10005;</span>{d}</li>)}
            </ul>
          </Chapter>

          <Chapter id="scope" n={4} title="Where this *applies.*">
            <p>This code applies at the venue, at any Zura Hack side events, in our group chats and online spaces, and in any communication between participants connected to the event.</p>
            <ul className="scope mono">{SCOPE.map((s) => <li key={s}>{s}</li>)}</ul>
          </Chapter>

          <Chapter id="reporting" n={5} title="*Reporting.*">
            <div className="report">
              <p className="mono report-k">If something isn&apos;t right, tell us</p>
              <p>If you experience or see something that breaks this code, tell us as soon as you can. Speak to any organiser or volunteer at the event, or email us.</p>
              <EmailCopy email="hack@zura.com.ng" subject="Code of conduct report" />
              <p className="report-small">We&apos;ll listen, keep your report as private as we can and act quickly. You don&apos;t need to have proof to make a report.</p>
            </div>
          </Chapter>

          <Chapter id="consequences" n={6} title="*Consequences.*">
            <p>Organisers will take whatever action they think is fair. That can include:</p>
            <ol className="ladder mono">
              <li>A warning</li>
              <li>Removal from the event</li>
              <li>Disqualification from prizes</li>
              <li>A ban from future Zura events</li>
              <li>Contacting the venue&apos;s security or local authorities, where needed</li>
            </ol>
          </Chapter>

          <Chapter id="contact" n={7} title="*Contact.*">
            <p>Questions about this code? Email <strong>hack@zura.com.ng</strong> or send a DM to <a href="https://x.com/zura_hack" target="_blank" rel="noopener">@zura_hack</a> on X.</p>
            <p className="mono coc-updated">Last updated November 2026.</p>
          </Chapter>
        </article>
      </div>
    </main>
  );
}
