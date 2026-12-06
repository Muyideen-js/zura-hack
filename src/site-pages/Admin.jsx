'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { supabase } from '../../lib/supabase/browser.js';
import { useParticipant } from '../hooks/useParticipant.js';
import { call, range } from '../components/console/lib.js';
import Builder from '../components/console/Builder.jsx';
import { Events, Judges, Overview, PanelHead, Participants, Results, StatusPill } from '../components/console/Panels.jsx';
import { Emails, Home, People, Staff } from '../components/console/Site.jsx';

const SITE_VIEWS = [['home', 'Home'], ['people', 'People'], ['emails', 'Emails'], ['staff', 'Staff']];
const EVENT_VIEWS = [['overview', 'Overview'], ['setup', 'Setup'], ['participants', 'Participants'], ['judges', 'Judges'], ['results', 'Results']];
const fade = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 }, transition: { duration: 0.25, ease: [0.2, 0.7, 0.2, 1] } };

function readUrl() {
  const q = new URLSearchParams(window.location.search);
  return { id: q.get('e') || '', view: q.get('v') || '' };
}

export default function Admin() {
  const router = useRouter();
  const { loading, user, profile } = useParticipant();
  const [staff, setStaff] = useState(null);
  const [events, setEvents] = useState(null);
  const [id, setId] = useState('');
  const [view, setView] = useState('home');
  const [peopleTab, setPeopleTab] = useState('accounts');
  const [ov, setOv] = useState(null);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const dirty = useRef(false);
  const start = useRef(null); // the screen in the address bar when the console opened
  if (start.current === null && typeof window !== 'undefined') start.current = readUrl();

  // Full-screen console: hide the public site's header and footer.
  useEffect(() => {
    if (!staff) return undefined;
    document.documentElement.dataset.console = '';
    return () => { delete document.documentElement.dataset.console; };
  }, [staff]);

  const loadEvents = useCallback(async () => {
    const list = await call('admin_hackathons');
    setEvents(list);
    return list;
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) { setStaff(false); return; }
    supabase.rpc('is_staff').then(({ data }) => {
      setStaff(!!data);
      if (!data) return;
      loadEvents().then((list) => {
        const u = start.current || { id: '', view: '' };
        if (u.id === 'new') { setId(''); setView('new'); }
        else if (!u.id && (u.view === 'events' || SITE_VIEWS.some(([k]) => k === u.view))) setView(u.view);
        else if (u.id && list.some((e) => e.id === u.id)) { setId(u.id); setView(EVENT_VIEWS.some(([k]) => k === u.view) ? u.view : 'overview'); }
      }).catch((e) => setError(e.message));
    });
  }, [loading, user, loadEvents]);

  const h = events?.find((e) => e.id === id) || null;

  const refresh = useCallback(async () => {
    if (!id) return;
    try { setOv(await call('admin_overview', { p_hackathon: id })); } catch (e) { setError(e.message); }
  }, [id]);
  useEffect(() => { setOv(null); refresh(); }, [refresh]);

  // Keep the address bar in step so a refresh lands on the same screen.
  useEffect(() => {
    if (!staff || events === null) return;
    const q = view === 'home' ? '' : view === 'new' ? '?e=new' : view === 'events' || SITE_VIEWS.some(([k]) => k === view) ? `?v=${view}` : `?e=${id}&v=${view}`;
    window.history.replaceState(null, '', `/admin${q}`);
  }, [staff, events, id, view]);

  function go(nextId, nextView) {
    if (nextView.startsWith('people:')) { setPeopleTab(nextView.split(':')[1]); nextView = 'people'; } else if (nextView === 'people') setPeopleTab('accounts');
    if (dirty.current && !window.confirm('You have unsaved changes. Leave without saving?')) return;
    dirty.current = false;
    setId(nextId); setView(nextView); setMenu(false); setError('');
    window.scrollTo({ top: 0 });
  }

  async function stage(status) {
    await call('admin_set_status', { p_hackathon: h.id, p_status: status });
    await loadEvents();
    await refresh();
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace('/');
  }

  // Anyone who isn't an organizer gets the normal 404 page, so the console isn't advertised.
  if (!loading && staff === false) notFound();
  if (loading || !staff || events === null) return <main id="main" className="cs-boot" aria-busy="true" />;

  const name = profile?.display_name || user.email;
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  let body;
  if (view === 'home') body = <Home name={name} goto={(v) => go('', v)} openEvent={(e) => go(e, 'overview')} />;
  else if (view === 'people') body = <People key={peopleTab} initialTab={peopleTab} />;
  else if (view === 'emails') body = <Emails />;
  else if (view === 'staff') body = <Staff />;
  else if (view === 'events') {
    body = <Events events={events} onOpen={(e) => go(e, 'overview')} onNew={() => go('', 'new')} onChanged={async (newId) => { await loadEvents(); if (newId) go(newId, 'setup'); }} />;
  } else if (view === 'new' || view === 'setup') {
    body = (
      <>
        <PanelHead title={h ? 'Setup' : 'Host a hackathon'} intro={h ? 'Everything about the event, in one place. Changes go live when you save.' : 'Fill in the details, save a draft, then publish when it is ready.'} />
        <Builder event={h} onDirty={(d) => { dirty.current = d; }} onSaved={async (savedId) => { await loadEvents(); dirty.current = false; setId(savedId); setView('setup'); }} />
      </>
    );
  } else if (!h) {
    body = null;
  } else if (!ov) {
    body = <p className="cs-note">Loading…</p>;
  } else if (view === 'overview') {
    body = (
      <>
        <PanelHead title={h.name} intro={`${range(h.starts_at, h.ends_at, h.timezone)} · ${h.registrations} registered`}>
          <button type="button" className="btn btn-line" onClick={() => go(h.id, 'setup')}>Edit setup</button>
          {h.status !== 'draft' && <a className="btn btn-signal" href={`/hackathon/${h.slug}`} target="_blank" rel="noopener">View page ↗</a>}
        </PanelHead>
        <Overview h={h} ov={ov} onStage={stage} goto={(v) => go(h.id, v)} />
      </>
    );
  } else if (view === 'participants') body = <Participants h={h} />;
  else if (view === 'judges') body = <Judges h={h} ov={ov} refresh={refresh} />;
  else if (view === 'results') body = <Results h={h} ov={ov} refresh={async () => { await loadEvents(); await refresh(); }} onStage={stage} />;

  return (
    <div className={`cs${menu ? ' cs-menu-open' : ''}`}>
      <div className="cs-topbar">
        <button type="button" className="cs-brand" onClick={() => go('', 'home')}>Zura Hack <span className="mono">Console</span></button>
        <button type="button" className="cs-burger mono" aria-expanded={menu} aria-controls="cs-side" onClick={() => setMenu((m) => !m)}>{menu ? 'Close' : 'Menu'}</button>
      </div>

      <aside id="cs-side" className="cs-side" aria-label="Console">
        <button type="button" className="cs-brand desk" onClick={() => go('', 'home')}>Zura Hack <span className="mono">Console</span></button>

        <nav className="cs-nav" aria-label="Site">
          <p className="cs-nav-h mono">Zura Hack</p>
          {SITE_VIEWS.map(([k, l]) => (
            <button key={k} type="button" className={view === k ? 'on' : ''} aria-current={view === k ? 'page' : undefined} onClick={() => go('', k)}>{l}</button>
          ))}
        </nav>

        <nav className="cs-nav" aria-label="Hackathons">
          <p className="cs-nav-h mono">Hackathons</p>
          <button type="button" className={view === 'events' ? 'on' : ''} aria-current={view === 'events' ? 'page' : undefined} onClick={() => go('', 'events')}>All hackathons<span className="mono">{events.length}</span></button>
          <button type="button" className={view === 'new' ? 'on' : ''} onClick={() => go('', 'new')}>+ Host a hackathon</button>
        </nav>

        {events.length > 0 && (
          <div className="cs-switch">
            <label className="mono" htmlFor="cs-event">Event</label>
            <select id="cs-event" className="cs-input" value={h?.id || ''} onChange={(e) => e.target.value && go(e.target.value, EVENT_VIEWS.some(([k]) => k === view) ? view : 'overview')}>
              <option value="">Choose a hackathon</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
        )}

        {h && (
          <nav className="cs-nav sub" aria-label={h.name}>
            <div className="cs-nav-event"><StatusPill status={h.status} /></div>
            {EVENT_VIEWS.map(([k, l], i) => (
              <button key={k} type="button" className={view === k ? 'on' : ''} aria-current={view === k ? 'page' : undefined} onClick={() => go(h.id, k)}>
                <span className="mono">{String(i + 1).padStart(2, '0')}</span>{l}
              </button>
            ))}
            {h.status !== 'draft' && <a href={`/hackathon/${h.slug}`} target="_blank" rel="noopener">Event page ↗</a>}
          </nav>
        )}

        <div className="cs-me">
          <span className="cs-avatar mono" aria-hidden="true">{initials}</span>
          <div><strong>{name}</strong><span className="mono">{profile?.username ? `@${profile.username}` : 'Organizer'}</span></div>
          <div className="cs-me-links">
            <Link href="/dashboard">Back to site</Link>
            <button type="button" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </aside>

      <main id="main" className="cs-main">
        {error && <p className="cs-error" role="alert">{error}</p>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${view}-${id}`} {...fade}>{body}</motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
