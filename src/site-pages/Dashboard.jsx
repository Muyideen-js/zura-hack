'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { buildPhase, useNow } from '../components/site/EventLive.jsx';
import { supabase } from '../../lib/supabase/browser.js';
import { useParticipant } from '../hooks/useParticipant.js';

const PROJECT = { draft: 'Draft saved', submitted: 'Submitted', under_review: 'Under review', winner: 'Winner', disqualified: 'Disqualified' };

export default function Dashboard() {
  const now = useNow();
  const { loading, user, profile, onboarded } = useParticipant();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (loading || !user) return;
    let live = true;
    (async () => {
      await supabase.rpc('claim_my_registrations');
      const { data: d, error: e } = await supabase.rpc('my_dashboard');
      if (!live) return;
      if (e) setError('We could not load your dashboard. Refresh to try again.');
      else setData(d);
    })();
    return () => { live = false; };
  }, [loading, user]);

  if (loading || (user && !data && !error)) {
    return <main id="main" className="dash"><div className="shell"><p className="mono dash-wait">Loading your dashboard…</p></div></main>;
  }

  if (!user) {
    return (
      <main id="main" className="dash">
        <div className="shell dash-empty">
          <span className="mono">Participant dashboard</span>
          <Words now as="h1" text="Sign up to see your *dashboard.*" />
          <Reveal now delay={0.2}><Link className="btn btn-signal" href="/auth?next=/dashboard">Sign up <span aria-hidden="true">&rarr;</span></Link></Reveal>
        </div>
      </main>
    );
  }

  const name = profile?.display_name || user.email.split('@')[0];
  const events = data?.events || [];

  return (
    <main id="main" className="dash">
      <div className="shell">
        <header className="dash-head">
          <div>
            <Reveal now className="ph-meta mono"><span>Dashboard</span><span>/</span><span>{profile?.craft || 'Builder'}</span></Reveal>
            <Words now as="h1" className="dash-title" text={`Hey, *${name.split(' ')[0]}.*`} />
          </div>
          <Reveal now className="row-gap" delay={0.2}>
            <Link className="btn btn-line btn-sm" href="/profile">Edit profile</Link>
            <button type="button" className="btn btn-line btn-sm" onClick={() => supabase.auth.signOut()}>Sign out</button>
          </Reveal>
        </header>

        {error && <p className="rg-error" role="alert">{error}</p>}

        {!onboarded && (
          <Reveal now className="dash-banner" delay={0.25}>
            <span>Finish your profile so you can join hackathons.</span>
            <Link className="btn btn-signal btn-sm" href="/profile?next=/dashboard">Finish profile <span aria-hidden="true">&rarr;</span></Link>
          </Reveal>
        )}

        {(data?.is_staff || data?.judging?.length > 0) && (
          <Reveal now className="dash-roles" delay={0.25}>
            {data.is_staff && <Link href="/admin" className="dash-role"><span className="mono">Organizer</span><strong>Organizer console</strong><span aria-hidden="true">&rarr;</span></Link>}
            {data.judging?.length > 0 && <Link href="/judge" className="dash-role"><span className="mono">Judge</span><strong>Score projects</strong><span aria-hidden="true">&rarr;</span></Link>}
          </Reveal>
        )}

        <section className="dash-section" aria-labelledby="dash-events-h">
          <div className="dash-section-head">
            <h2 id="dash-events-h" className="mono">Your hackathons</h2>
            <Link href="/hackathon" className="mono">Find more <span aria-hidden="true">&rarr;</span></Link>
          </div>
          {events.length ? (
            <ul className="dash-events">
              {events.map((ev, i) => {
                const phase = buildPhase(ev, now);
                return (
                  <Reveal as="li" key={ev.slug} delay={0.1 + i * 0.06}>
                    <Link className="dash-event" href={`/dashboard/${ev.slug}`}>
                      <span className={`ev-status mono ${phase.tone}`}>{phase.tone === 'live' && <i aria-hidden="true"></i>}{phase.label || '…'}</span>
                      <h3>{ev.name}</h3>
                      <dl>
                        <div><dt className="mono">Team</dt><dd>{ev.team_name ? `${ev.team_name} · ${ev.members}/${ev.max_team_size || 4}` : 'No team yet'}</dd></div>
                        <div><dt className="mono">Project</dt><dd>{PROJECT[ev.project_status] || 'Not started'}</dd></div>
                      </dl>
                      <span className="dash-event-go">Open workspace <span aria-hidden="true">&rarr;</span></span>
                    </Link>
                  </Reveal>
                );
              })}
            </ul>
          ) : (
            <div className="dash-none">
              <p>You haven&apos;t joined a hackathon yet.</p>
              <Link className="btn btn-signal" href="/hackathon">Find a hackathon <span aria-hidden="true">&rarr;</span></Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
