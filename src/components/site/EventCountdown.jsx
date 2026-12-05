'use client';

import { useEffect, useState } from 'react';

function remaining(target) {
  return Math.max(0, new Date(target).getTime() - Date.now());
}

function parts(ms) {
  const total = Math.floor(ms / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

export function EventCountdown({ startsAt, endsAt }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  const closed = now >= end;
  const live = now >= start && !closed;
  const countdown = parts(remaining(live ? endsAt : startsAt));

  return (
    <div className={`event-countdown${closed ? ' is-closed' : ''}`} aria-live="polite">
      {closed ? (
        <><span className="mono">Event status</span><strong>Closed</strong><p>Registration and submissions are closed for this edition.</p></>
      ) : (
        <>
          <span className="mono">{live ? 'Event ends in' : 'Event starts in'}</span>
          <div className="countdown-grid" aria-label={`${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds`}>
            {Object.entries(countdown).map(([label, value]) => <div key={label}><strong>{String(value).padStart(2, '0')}</strong><span className="mono">{label}</span></div>)}
          </div>
        </>
      )}
    </div>
  );
}

export function RegistrationStatus({ opensAt, closesAt }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const open = (!opensAt || now >= new Date(opensAt).getTime()) && (!closesAt || now <= new Date(closesAt).getTime());
  if (!open) return <div className="closed-banner mono" role="status">Registration closed</div>;
  return <a className="btn btn-signal btn-lg" href="/register">Register <span aria-hidden="true">&rarr;</span></a>;
}
