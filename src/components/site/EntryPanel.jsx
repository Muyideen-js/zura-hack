'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import HackerPass, { Choice } from './HackerPass.jsx';
import CommunityCard from './CommunityCard.jsx';
import DiscordCard from './DiscordCard.jsx';
import { registrationState, useNow } from './EventLive.jsx';
import { supabase } from '../../../lib/supabase/browser.js';
import { useParticipant } from '../../hooks/useParticipant.js';

const TEAMS = [
  { v: 'Yes, I have a team', d: 'Coming as a squad.' },
  { v: 'Looking for a team', d: 'Match me with people.' },
  { v: 'Prefer to build solo', d: 'Just me.' },
];
const FORMAT_VALUE = { online: 'Online', in_person: 'In-person' };
const EASE = [0.2, 0.7, 0.2, 1];

function Steps({ at }) {
  return (
    <ol className="entry-steps mono" aria-label="Steps to join">
      {['Sign up', 'Profile', 'Join'].map((s, i) => (
        <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span>{i < at ? '✓' : String(i + 1).padStart(2, '0')}</span>{s}
        </li>
      ))}
    </ol>
  );
}

export default function EntryPanel({ event, discord = false }) {
  const now = useNow();
  const { loading, user, profile, onboarded } = useParticipant();
  const [registration, setRegistration] = useState(undefined); // undefined = not checked yet
  const [form, setForm] = useState({ team: 'Looking for a team', format: 'Online', idea: '', agree: false });
  const [team, setTeam] = useState(null); // the team they're actually in, once they're registered
  const [community, setCommunity] = useState(null); // community chat link, only given to registrants
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const here = `/hackathon/${event.slug}`;

  useEffect(() => {
    if (loading) return;
    if (!user) { setRegistration(null); return; }
    let live = true;
    (async () => {
      await supabase.rpc('claim_my_registrations');
      const { data } = await supabase
        .from('registrations')
        .select('id,format,team_preference,created_at')
        .eq('hackathon_id', event.id)
        .eq('user_id', user.id)
        .maybeSingle();
      if (live) setRegistration(data || null);
    })();
    return () => { live = false; };
  }, [loading, user, event.id]);

  useEffect(() => {
    if (!registration) { setTeam(null); return undefined; }
    let live = true;
    supabase.rpc('my_community_url', { p_hackathon: event.id }).then(({ data }) => { if (live) setCommunity(data || null); });
    supabase.rpc('my_dashboard').then(({ data }) => {
      const ev = data?.events?.find((x) => x.slug === event.slug);
      if (live) setTeam(ev?.team_name ? { name: ev.team_name, members: ev.members, cap: ev.max_team_size } : null);
    });
    return () => { live = false; };
  }, [registration, event.slug, event.id]);

  async function join(e) {
    e.preventDefault();
    if (!form.agree) return setError('Please agree to the code of conduct.');
    setBusy(true);
    setError('');
    const format = FORMAT_VALUE[event.format] || form.format;
    const { data, error: insertError } = await supabase.from('registrations').insert({
      hackathon_id: event.id,
      user_id: user.id,
      name: profile.display_name,
      email: user.email.toLowerCase(),
      phone: profile.phone || null,
      format,
      role: profile.craft,
      level: profile.level,
      skills: (profile.skills || []).join(', ') || null,
      team_preference: form.team,
      idea: form.idea.trim() || null,
    }).select('id,format,team_preference,created_at').single();
    setBusy(false);
    if (insertError) {
      setError(insertError.code === '23505' ? 'This email is already registered for this hackathon.' : 'We could not register you. Please try again.');
      return;
    }
    setRegistration(data);
  }

  const reg = registrationState(now, event.opensAt, event.closesAt);
  let view = 'loading';
  if (!loading && registration !== undefined && now !== null) {
    if (registration) view = 'joined';
    else if (reg !== 'open') view = reg;
    else if (!user) view = 'signup';
    else if (!onboarded) view = 'profile';
    else view = 'join';
  }

  return (
    <div className="entry" id="join">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={view} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.35, ease: EASE }}>
          {view === 'loading' && <div className="entry-card entry-loading" aria-busy="true"><span className="mono">Checking your spot…</span></div>}

          {view === 'upcoming' && (
            <div className="entry-card">
              <span className="entry-k mono">Registration</span>
              <h2>Opens {event.opensLabel}.</h2>
              <p>Sign up now so you&apos;re ready.</p>
              {!user && <Link className="btn btn-signal" href={`/auth?next=${encodeURIComponent(here)}`}>Sign up <span aria-hidden="true">&rarr;</span></Link>}
            </div>
          )}

          {view === 'closed' && (
            <div className="entry-card">
              <span className="entry-k mono">Registration</span>
              <h2>Closed.</h2>
              <p>Registration for this hackathon has ended.</p>
              <Link className="btn btn-line" href="/hackathon">Other hackathons <span aria-hidden="true">&rarr;</span></Link>
            </div>
          )}

          {view === 'signup' && (
            <div className="entry-card entry-cta">
              <Steps at={0} />
              <h2>Join this hackathon.</h2>
              <p>Create your free account to get your spot.</p>
              <Link className="btn btn-signal" href={`/auth?next=${encodeURIComponent(here)}`}>Sign up to join <span aria-hidden="true">&rarr;</span></Link>
              <p className="entry-fine">Already have an account? <Link href={`/signin?next=${encodeURIComponent(here)}`}>Sign in</Link></p>
            </div>
          )}

          {view === 'profile' && (
            <div className="entry-card entry-cta">
              <Steps at={1} />
              <h2>Finish your profile.</h2>
              <p>One minute. Then you can join.</p>
              <Link className="btn btn-signal" href={`/profile?next=${encodeURIComponent(here)}`}>Create profile <span aria-hidden="true">&rarr;</span></Link>
            </div>
          )}

          {view === 'join' && (
            <form className="entry-card" onSubmit={join} noValidate>
              <Steps at={2} />
              <h2>Grab your spot, {profile.display_name.split(' ')[0]}.</h2>
              {event.format === 'both' && (
                <>
                  <p className="rg-q mono">Format</p>
                  <Choice name="format" options={['In-person', 'Online']} value={form.format} onChange={(v) => setForm((f) => ({ ...f, format: v }))} />
                </>
              )}
              <p className="rg-q mono">Team</p>
              <Choice name="team" options={TEAMS} value={form.team} onChange={(v) => setForm((f) => ({ ...f, team: v }))} cols={1} />
              <div className="field">
                <label htmlFor="entry-idea">Idea <span className="opt">optional</span></label>
                <textarea id="entry-idea" className="input" rows={2} placeholder="What might you build?" value={form.idea} onChange={(e) => setForm((f) => ({ ...f, idea: e.target.value }))} />
              </div>
              <label className="agree">
                <input type="checkbox" checked={form.agree} onChange={(e) => setForm((f) => ({ ...f, agree: e.target.checked }))} />
                <span className="ck-box" aria-hidden="true"></span>
                <span>I agree to the <Link href="/code-of-conduct">code of conduct</Link>.</span>
              </label>
              <p className="rg-error" role="alert">{error}</p>
              <button className="btn btn-signal" type="submit" disabled={busy}>{busy ? 'Joining…' : 'Join hackathon'} <span aria-hidden="true">&rarr;</span></button>
            </form>
          )}

          {view === 'joined' && (
            <div className="entry-joined">
              {discord && event.discordRequired && <DiscordCard hackathonId={event.id} required />}
              <CommunityCard url={community} compact />
              {discord && !event.discordRequired && <DiscordCard hackathonId={event.id} />}
              <HackerPass
                stamped="sent"
                data={{ event: event.name, name: profile?.display_name, email: user.email, handle: profile?.username, role: profile?.craft, level: profile?.level, skills: (profile?.skills || []).join(', '), team: team ? `${team.name} · ${team.members}/${team.cap}` : 'None yet', format: registration.format }}
              />
              <p className="mono entry-k">{team ? `You're in team ${team.name}. Build and submit from your workspace.` : "You're registered. Form your team and submit from your workspace."}</p>
              <Link className="btn btn-signal" href={`/dashboard/${event.slug}`}>Open your workspace <span aria-hidden="true">&rarr;</span></Link>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
