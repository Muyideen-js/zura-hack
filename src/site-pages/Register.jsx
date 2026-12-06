'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { supabase } from '../../lib/supabase/browser.js';

const STEPS = ['You', 'Format', 'Craft', 'Team', 'Confirm'];
const FORMATS = [
  { v: 'In-person', d: 'In the room with everyone else.' },
  { v: 'Online', d: 'From wherever you build best.' },
  { v: 'Both', d: "Keep me posted on every edition." },
];
const ROLES = ['Developer', 'Designer', 'Founder', 'Student', 'Product manager', 'Other'];
const LEVELS = ['Beginner', 'Intermediate', 'Experienced'];
const TEAMS = [
  { v: 'Yes, I have a team', d: 'We are coming as a squad.' },
  { v: 'Looking for a team', d: 'Match me with good people.' },
  { v: 'Prefer to build solo', d: 'Just me and my laptop.' },
];

const EMPTY = { name: '', email: '', phone: '', format: 'Both', role: '', level: 'Intermediate', skills: '', team: 'Looking for a team', idea: '', agree: false, newsletter: false };

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function Pass({ data, stamped }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [10, -10]), { stiffness: 160, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], [-14, 14]), { stiffness: 160, damping: 18 });
  const gx = useTransform(mx, [0, 1], [0, 100]);
  const gy = useTransform(my, [0, 1], [0, 100]);
  const sheen = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,.55), transparent 45%)`;

  const seed = hash(`${data.name}|${data.email}`);
  const number = `ZH-26-${String(seed % 10000).padStart(4, '0')}`;
  const bars = useMemo(() => Array.from({ length: 42 }, (_, i) => ((seed >> (i % 31)) & 3) + 1), [seed]);

  function move(e) {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  }
  function leave() { mx.set(0.5); my.set(0.5); }

  return (
    <div className="pass-stage" onPointerMove={move} onPointerLeave={leave}>
      <motion.div className={`pass${stamped ? ' stamped' : ''}`} style={reduce ? undefined : { rotateX: rx, rotateY: ry }}>
        <motion.span className="pass-sheen" style={{ backgroundImage: sheen }} aria-hidden="true" />
        <div className="pass-top mono">
          <span>Zura Hack / 2026</span>
          <span>Hacker pass</span>
        </div>
        <div className="pass-format mono">{data.format}</div>
        <p className="pass-name">{data.name || 'Your name'}</p>
        <p className="pass-role">{data.role || 'Your craft'}</p>
        <dl className="pass-grid mono">
          <div><dt>Level</dt><dd>{data.level}</dd></div>
          <div><dt>Team</dt><dd>{data.team.replace('Yes, I have a team', 'Has a team').replace('Looking for a team', 'Looking').replace('Prefer to build solo', 'Solo')}</dd></div>
          <div><dt>Skills</dt><dd>{data.skills || '—'}</dd></div>
          <div><dt>No.</dt><dd>{number}</dd></div>
        </dl>
        <div className="pass-cut" aria-hidden="true"></div>
        <div className="pass-foot">
          <div className="barcode" aria-hidden="true">{bars.map((w, i) => <i key={i} style={{ width: w }}></i>)}</div>
          <span className="pass-z" aria-hidden="true">&#8599;</span>
        </div>
        <AnimatePresence>
          {stamped && (
            <motion.div className="stamp mono" initial={{ scale: 2.4, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -14 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
              {stamped === 'sent' ? 'On the list' : 'Almost there'}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

function Choice({ name, options, value, onChange, cols = 3 }) {
  return (
    <div className={`cards cards-${cols}`} role="radiogroup" aria-label={name}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.v;
        const d = typeof o === 'string' ? null : o.d;
        return (
          <label key={v} className={`card-opt${value === v ? ' on' : ''}`}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span className="card-v">{v}</span>
            {d && <span className="card-d">{d}</span>}
          </label>
        );
      })}
    </div>
  );
}

export default function Register() {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [data, setData] = useState(EMPTY);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(null); // null | 'sent'
  const [busy, setBusy] = useState(false);
  const firstField = useRef(null);
  const set = (k) => (v) => setData((d) => ({ ...d, [k]: v && v.target ? (v.target.type === 'checkbox' ? v.target.checked : v.target.value) : v }));

  const summary = [
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Phone / WhatsApp: ${data.phone || 'not given'}`,
    `Format: ${data.format}`,
    `Role: ${data.role || 'not given'}`,
    `Experience: ${data.level}`,
    `Skills: ${data.skills || 'not given'}`,
    `Team: ${data.team}`,
    `Idea: ${data.idea || 'not given'}`,
  ].join('\n');
  function check(s) {
    if (s === 0) {
      if (!data.name.trim()) return 'Add your full name so we know who you are.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return 'Enter a valid email address, like you@example.com.';
    }
    if (s === 4 && !data.agree) return 'Please agree to the code of conduct to join.';
    return '';
  }

  function go(next) {
    if (next > step) {
      const msg = check(step);
      if (msg) { setError(msg); return; }
    }
    setError('');
    setDir(next > step ? 1 : -1);
    setStep(next);
  }

  async function submit(e) {
    e.preventDefault();
    if (step < STEPS.length - 1) { go(step + 1); return; }
    const msg = check(0) || check(4);
    if (msg) { setError(msg); return; }
    setError('');
    setBusy(true);
    try {
      const { data: event, error: eventError } = await supabase
        .from('hackathons')
        .select('id')
        .in('status', ['published', 'registration_open'])
        .lte('registration_opens_at', new Date().toISOString())
        .gte('registration_closes_at', new Date().toISOString())
        .order('starts_at', { ascending: true, nullsFirst: false })
        .limit(1)
        .maybeSingle();
      if (eventError) throw eventError;
      if (!event) {
        setError('Registration is not open yet. Please check back soon.');
        return;
      }

      const { data: auth } = await supabase.auth.getUser();
      const { error: registrationError } = await supabase.from('registrations').insert({
        hackathon_id: event.id,
        user_id: auth.user?.id || null,
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone.trim() || null,
        format: data.format,
        role: data.role,
        level: data.level,
        skills: data.skills.trim() || null,
        team_preference: data.team,
        idea: data.idea.trim() || null,
        newsletter_consent: data.newsletter,
      });
      if (registrationError) {
        if (registrationError.code === '23505') throw new Error('That email is already registered for this hackathon.');
        throw registrationError;
      }

      if (data.newsletter) {
        const { error: newsletterError } = await supabase.from('newsletter_subscribers').insert({
          email: data.email.trim().toLowerCase(),
          name: data.name.trim(),
        });
        if (newsletterError && newsletterError.code !== '23505') console.warn('Newsletter signup failed:', newsletterError);
      }
      setStatus('sent');
    } catch (submitError) {
      setError(submitError.message || 'We could not save your registration. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const variants = {
    enter: (d) => ({ opacity: 0, x: d * 60 }),
    center: { opacity: 1, x: 0 },
    exit: (d) => ({ opacity: 0, x: d * -60 }),
  };

  return (
    <main id="main" className="rg">
      <div className="shell rg-grid">
        <div className="rg-left">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Register</span></Reveal>
          <Words now as="h1" className="rg-title" text="Get your *hacker pass.*" />
          <Reveal now as="p" className="rg-lede" delay={0.2}>Register your interest and you&apos;ll be first to know when spots open, in the room or online.</Reveal>

          {!status ? (
            <form className="rg-form" noValidate onSubmit={submit}>
              <ol className="rg-steps mono" aria-label="Progress">
                {STEPS.map((s, k) => (
                  <li key={s} className={k === step ? 'now' : k < step ? 'done' : ''} aria-current={k === step ? 'step' : undefined}>
                    <span>{String(k + 1).padStart(2, '0')}</span>{s}
                  </li>
                ))}
              </ol>
              <div className="rg-progress" aria-hidden="true"><motion.span animate={{ scaleX: (step + 1) / STEPS.length }} transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }} /></div>

              <div className="rg-stage">
                <AnimatePresence mode="wait" custom={dir} initial={false}>
                  <motion.fieldset
                    key={step}
                    className="rg-step"
                    custom={dir}
                    variants={variants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
                    onAnimationComplete={() => firstField.current && firstField.current.focus({ preventScroll: true })}
                  >
                    {step === 0 && (
                      <>
                        <legend>First, who are you?</legend>
                        <div className="field">
                          <label htmlFor="f-name">Full name</label>
                          <input ref={firstField} id="f-name" className="input" autoComplete="name" placeholder="Amina Bello" value={data.name} onChange={set('name')} />
                        </div>
                        <div className="field">
                          <label htmlFor="f-email">Email</label>
                          <input id="f-email" type="email" className="input" autoComplete="email" placeholder="you@example.com" value={data.email} onChange={set('email')} />
                        </div>
                        <div className="field">
                          <label htmlFor="f-phone">Phone or WhatsApp <span className="opt">optional</span></label>
                          <input id="f-phone" type="tel" className="input" autoComplete="tel" placeholder="080 0000 0000" value={data.phone} onChange={set('phone')} />
                        </div>
                      </>
                    )}
                    {step === 1 && (
                      <>
                        <legend>How do you want to hack?</legend>
                        <Choice name="format" options={FORMATS} value={data.format} onChange={set('format')} />
                      </>
                    )}
                    {step === 2 && (
                      <>
                        <legend>What do you do?</legend>
                        <p className="rg-q mono">I am a</p>
                        <Choice name="role" options={ROLES} value={data.role} onChange={set('role')} />
                        <p className="rg-q mono">Experience</p>
                        <Choice name="level" options={LEVELS} value={data.level} onChange={set('level')} />
                        <div className="field">
                          <label htmlFor="f-skills">Skills and tools <span className="opt">optional</span></label>
                          <input ref={firstField} id="f-skills" className="input" placeholder="React, Python, Figma, Solidity" value={data.skills} onChange={set('skills')} />
                        </div>
                      </>
                    )}
                    {step === 3 && (
                      <>
                        <legend>Got a team?</legend>
                        <Choice name="team" options={TEAMS} value={data.team} onChange={set('team')} />
                        <div className="field">
                          <label htmlFor="f-idea">An idea you&apos;d love to build <span className="opt">optional</span></label>
                          <textarea ref={firstField} id="f-idea" className="input" rows={3} placeholder="A WhatsApp bot that helps farmers check market prices" value={data.idea} onChange={set('idea')} />
                        </div>
                      </>
                    )}
                    {step === 4 && (
                      <>
                        <legend>Look good?</legend>
                        <pre className="rg-summary mono">{summary}</pre>
                        <label className="agree">
                          <input type="checkbox" checked={data.agree} onChange={set('agree')} />
                          <span className="ck-box" aria-hidden="true"></span>
                          <span>I agree to follow the <Link href="/code-of-conduct">Zura Hack code of conduct</Link>.</span>
                        </label>
                        <label className="agree">
                          <input type="checkbox" checked={data.newsletter} onChange={set('newsletter')} />
                          <span className="ck-box" aria-hidden="true"></span>
                          <span>Send me Zura Hack updates and future event news.</span>
                        </label>
                      </>
                    )}
                  </motion.fieldset>
                </AnimatePresence>
              </div>

              <p className="rg-error" role="alert">{error}</p>
              <div className="rg-nav">
                {step > 0 && <button type="button" className="btn btn-line" onClick={() => go(step - 1)}>&larr; Back</button>}
                <button type="submit" className="btn btn-signal" disabled={busy}>
                  {step < STEPS.length - 1 ? <>Continue <span aria-hidden="true">&rarr;</span></> : busy ? 'Saving…' : <>Register <span aria-hidden="true">&rarr;</span></>}
                </button>
                <span className="rg-enter mono" aria-hidden="true">or press Enter &#9166;</span>
              </div>
            </form>
          ) : (
            <motion.div className="rg-done" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <p className="mono">Registration received</p>
              <h2>You&apos;re registered.</h2>
              <p>We&apos;ve saved your details for the next Zura Hack. We&apos;ll send event updates to your email.</p>
            </motion.div>
          )}
        </div>

        <div className="rg-right">
          <Pass data={data} stamped={status} />
          <p className="mono rg-caption">Your pass updates as you type. Move your cursor over it.</p>
        </div>
      </div>
    </main>
  );
}
