'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { supabase } from '../../lib/supabase/browser.js';

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      if (!mounted) return;
      if (!auth.user) { setLoading(false); return; }
      setUser(auth.user);
      // Attach registrations submitted before signing in (matched on verified email).
      const { error: claimError } = await supabase.rpc('claim_my_registrations');
      if (claimError) console.warn('Could not link earlier registrations:', claimError);
      const [{ data: profileData }, { data: registrationData }] = await Promise.all([
        supabase.from('profiles').select('display_name,email,role,skills').eq('id', auth.user.id).maybeSingle(),
        supabase.from('registrations').select('id,name,email,format,role,level,team_preference,idea,status,created_at,hackathons(name,slug,starts_at,ends_at)').eq('user_id', auth.user.id).order('created_at', { ascending: false }),
      ]);
      if (mounted) { setProfile(profileData); setRegistrations(registrationData || []); setLoading(false); }
    }
    load();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) { setUser(null); setProfile(null); setRegistrations([]); return; }
      // Defer so we don't call Supabase from inside the auth callback.
      if (event === 'SIGNED_IN') setTimeout(load, 0);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  async function signOut() { await supabase.auth.signOut(); }

  if (loading) return <main id="main" className="dash"><div className="shell"><p className="mono">Loading dashboard…</p></div></main>;
  if (!user) return <main id="main" className="dash"><div className="shell dash-empty"><span className="mono">Participant access</span><h1>Sign in to see your dashboard.</h1><p>Your registration, team and project tools live here.</p><Link className="btn btn-signal" href="/auth">Sign in <span aria-hidden="true">&rarr;</span></Link></div></main>;

  return (
    <main id="main" className="dash">
      <div className="shell">
        <div className="dash-head"><div><Reveal now className="ph-meta mono"><span>Participant dashboard</span><span>/</span><span>{profile?.role || 'Builder'}</span></Reveal><Words now as="h1" className="dash-title" text={`Welcome, *${profile?.display_name || user.email?.split('@')[0] || 'builder'}.*`} /></div><button type="button" className="btn btn-line" onClick={signOut}>Sign out</button></div>
        <div className="dash-grid">
          <section className="dash-main"><div className="dash-section-head"><span className="mono">Your hackathons</span><Link href="/hackathon">Explore events <span aria-hidden="true">&rarr;</span></Link></div>{registrations.length ? registrations.map((registration) => <article className="dash-event" key={registration.id}><div><span className="mono">{registration.status}</span><h2>{registration.hackathons?.name || 'Zura Hack'}</h2><p>{registration.format} · {registration.role} · {registration.team_preference}</p></div><Link className="btn btn-signal" href={`/hackathon/${registration.hackathons?.slug || 'beta-edition'}`}>View event <span aria-hidden="true">&rarr;</span></Link></article>) : <div className="dash-empty"><h2>No registrations yet.</h2><p>Find an event and register to start building your participant profile.</p><Link className="btn btn-signal" href="/hackathon">Find a hackathon <span aria-hidden="true">&rarr;</span></Link></div>}</section>
          <aside className="dash-side"><div className="dash-profile"><span className="mono">Profile</span><strong>{profile?.display_name || user.email}</strong><p>{profile?.email || user.email}</p><Link href="/register" className="link-arrow mono">Update registration <span aria-hidden="true">&rarr;</span></Link></div><div className="dash-next"><span className="mono">Coming next</span><h2>Teams and submissions</h2><p>Create a team, join your builders and submit your project from this dashboard.</p></div></aside>
        </div>
      </div>
    </main>
  );
}
