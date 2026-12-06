'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// Ticks every second after mount; null during server render to avoid hydration mismatches.
export function useNow() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

const t = (v) => (v ? new Date(v).getTime() : null);

export function registrationState(now, opensAt, closesAt) {
  if (now === null) return 'unknown';
  if (opensAt && now < t(opensAt)) return 'upcoming';
  if (closesAt && now > t(closesAt)) return 'closed';
  return 'open';
}

export function EventStatus({ opensAt, closesAt, startsAt, endsAt }) {
  const now = useNow();
  let label = 'Loading';
  let tone = '';
  if (now !== null) {
    if (endsAt && now >= t(endsAt)) { label = 'Ended'; tone = 'off'; }
    else if (startsAt && now >= t(startsAt)) { label = 'Live now'; tone = 'live'; }
    else {
      const reg = registrationState(now, opensAt, closesAt);
      label = reg === 'open' ? 'Registration open' : reg === 'upcoming' ? 'Registration soon' : 'Registration closed';
      tone = reg === 'open' ? 'live' : 'off';
    }
  }
  return <span className={`ev-status mono ${tone}`}>{tone === 'live' && <i aria-hidden="true"></i>}{label}</span>;
}

function split(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [['Days', Math.floor(s / 86400)], ['Hours', Math.floor((s % 86400) / 3600)], ['Mins', Math.floor((s % 3600) / 60)], ['Secs', s % 60]];
}

export function EventClock({ startsAt, endsAt }) {
  const now = useNow();
  const start = t(startsAt);
  const end = t(endsAt);
  if (!start || !end) return <p className="ev-clock-note">Dates announcing soon.</p>;
  const ended = now !== null && now >= end;
  const live = now !== null && now >= start && !ended;
  const parts = now === null ? split(0).map(([k]) => [k, null]) : split((live ? end : start) - now);

  if (ended) return <div className="ev-clock is-ended"><strong>Ended</strong><p>Registration and submissions are closed.</p></div>;
  return (
    <div className="ev-clock">
      <p className="mono ev-clock-label">{live ? 'Ends in' : 'Kickoff in'}</p>
      <div className="ev-clock-cells" role="timer" aria-live="off">
        {parts.map(([k, v]) => (
          <div key={k}><strong>{v === null ? '--' : String(v).padStart(2, '0')}</strong><span className="mono">{k}</span></div>
        ))}
      </div>
    </div>
  );
}

export function EventTimeline({ phases }) {
  const now = useNow();
  const reduce = useReducedMotion();
  const done = now === null ? 0 : phases.filter((p) => p.at && t(p.at) <= now).length;
  // Fill the rail up to the last milestone that has passed.
  const progress = phases.length > 1 && done > 0 ? Math.min(1, (done - 1) / (phases.length - 1)) : 0;
  return (
    <div className="ev-time">
      <span className="ev-time-rail" aria-hidden="true">
        <motion.span initial={reduce ? false : { scaleY: 0 }} animate={{ scaleY: progress }} transition={{ duration: 1.2, ease: [0.76, 0, 0.24, 1], delay: 0.3 }} />
      </span>
      <ol>
      {phases.map((p, i) => {
        const state = i < done ? 'done' : i === done ? 'next' : '';
        return (
          <li key={p.labels.join()} className={state}>
            <i aria-hidden="true"></i>
            <div>
              <strong>{p.labels.join(' · ')}</strong>
              <span className="mono">{p.when}</span>
            </div>
            {state === 'next' && now !== null && <em className="mono">Next</em>}
          </li>
        );
      })}
      </ol>
    </div>
  );
}
