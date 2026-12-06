'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { formatWhen } from '../components/site/EventLive.jsx';
import { supabase } from '../../lib/supabase/browser.js';
import { useParticipant } from '../hooks/useParticipant.js';

function ScoreForm({ project, rubrics, open, onSaved }) {
  const [scores, setScores] = useState({});
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setScores(Object.fromEntries(rubrics.map((r) => [r.id, project.scores?.[r.id] ?? null])));
    setFeedback(project.feedback || '');
    setError(''); setSaved(false);
  }, [project, rubrics]);

  const disabled = !open || project.own_team;
  const total = rubrics.reduce((sum, r) => sum + (scores[r.id] ?? 0), 0);
  const max = rubrics.reduce((sum, r) => sum + r.max, 0);

  async function save(e) {
    e.preventDefault();
    if (rubrics.some((r) => scores[r.id] === null || scores[r.id] === undefined)) return setError('Score every criterion first.');
    setBusy(true); setError('');
    const { error: err } = await supabase.rpc('score_project', { p_project: project.id, p_scores: scores, p_feedback: feedback });
    setBusy(false);
    if (err) return setError(err.message);
    setSaved(true);
    onSaved();
  }

  return (
    <form className="jd-form" onSubmit={save}>
      {rubrics.map((r) => (
        <fieldset key={r.id} className="jd-rubric" disabled={disabled}>
          <legend><strong>{r.name}</strong><span className="mono">{scores[r.id] ?? '–'} / {r.max}</span></legend>
          {r.description && <p>{r.description}</p>}
          <div className="jd-scale" role="radiogroup" aria-label={`${r.name} score`}>
            {Array.from({ length: r.max + 1 }, (_, n) => (
              <label key={n} className={scores[r.id] === n ? 'on' : ''}>
                <input type="radio" name={`${project.id}-${r.id}`} value={n} checked={scores[r.id] === n} onChange={() => { setSaved(false); setScores((s) => ({ ...s, [r.id]: n })); }} />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="field">
        <label htmlFor="jd-feedback">Feedback for the team <span className="opt">optional</span></label>
        <textarea id="jd-feedback" className="input" rows={3} maxLength={2000} disabled={disabled} value={feedback} onChange={(e) => { setSaved(false); setFeedback(e.target.value); }} />
      </div>
      <p className="rg-error" role="alert">{error}</p>
      <div className="jd-foot">
        <span className="mono">Total {total} / {max}</span>
        {saved && <span className="mono ws-saved" role="status">Saved</span>}
        <button className="btn btn-signal" type="submit" disabled={disabled || busy}>{busy ? 'Saving…' : 'Save score'} <span aria-hidden="true">&rarr;</span></button>
      </div>
    </form>
  );
}

export default function Judge() {
  const { loading, user } = useParticipant();
  const [events, setEvents] = useState(null);
  const [slug, setSlug] = useState('');
  const [queue, setQueue] = useState(null);
  const [active, setActive] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (loading || !user) return;
    supabase.rpc('my_dashboard').then(({ data }) => {
      const list = data?.judging || [];
      setEvents(list);
      const wanted = new URLSearchParams(window.location.search).get('event');
      setSlug(list.find((e) => e.slug === wanted)?.slug || list[0]?.slug || '');
    });
  }, [loading, user]);

  const load = useCallback(async () => {
    if (!slug) return;
    const { data, error: err } = await supabase.rpc('judge_queue', { p_slug: slug });
    if (err) { setError(err.message); return; }
    setQueue(data);
    setActive((a) => a || data.projects[0]?.id || null);
  }, [slug]);

  useEffect(() => { setQueue(null); setActive(null); load(); }, [load]);

  if (loading || (user && events === null)) return <main id="main" className="jd"><div className="shell"><p className="mono dash-wait">Loading…</p></div></main>;

  if (!user || !events.length) {
    return (
      <main id="main" className="jd">
        <div className="shell dash-empty">
          <span className="mono">Judging</span>
          <h1>{user ? 'You are not judging any hackathon yet.' : 'Sign in to judge.'}</h1>
          <Link className="btn btn-signal" href={user ? '/dashboard' : '/auth?next=/judge'}>{user ? 'Back to dashboard' : 'Sign in'} <span aria-hidden="true">&rarr;</span></Link>
        </div>
      </main>
    );
  }

  const project = queue?.projects.find((p) => p.id === active);
  const scoredCount = queue ? queue.projects.filter((p) => Object.keys(p.scores || {}).length > 0).length : 0;

  return (
    <main id="main" className="jd">
      <div className="shell">
        <header className="ws-head">
          <Reveal now className="ev-crumbs mono"><Link href="/dashboard">Dashboard</Link><span>/</span><span>Judging</span></Reveal>
          <div className="ev-title-row">
            <Words now as="h1" className="ev-title" text="Score *projects.*" />
            {events.length > 1 && (
              <select className="input jd-event" aria-label="Hackathon" value={slug} onChange={(e) => setSlug(e.target.value)}>
                {events.map((e) => <option key={e.slug} value={e.slug}>{e.name}</option>)}
              </select>
            )}
          </div>
          {queue && <p className="ev-summary">{queue.hackathon.name} · {scoredCount} of {queue.projects.length} scored</p>}
        </header>

        {error && <p className="rg-error" role="alert">{error}</p>}
        {queue && !queue.judging_open && (
          <p className="dash-banner"><span>{queue.hackathon.status === 'completed' ? 'Results are published. Scoring is closed.' : `Judging opens after submissions close on ${formatWhen(queue.hackathon.submission_closes_at)}. You can preview projects now.`}</span></p>
        )}

        {queue && (queue.projects.length ? (
          <div className="jd-grid">
            <ol className="jd-list" aria-label="Projects">
              {queue.projects.map((p, i) => {
                const done = Object.keys(p.scores || {}).length > 0;
                return (
                  <li key={p.id}>
                    <button type="button" className={p.id === active ? 'on' : ''} aria-current={p.id === active ? 'true' : undefined} onClick={() => setActive(p.id)}>
                      <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                      <span><strong>{p.name}</strong><small>{p.team}</small></span>
                      <i className={done ? 'done' : ''} aria-label={done ? 'Scored' : 'Not scored'}>{done ? '✓' : ''}</i>
                    </button>
                  </li>
                );
              })}
            </ol>
            <AnimatePresence mode="wait" initial={false}>
              {project && (
                <motion.article key={project.id} className="ev-block jd-detail" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}>
                  <span className="mono ws-dim">{project.team}{project.track ? ` · ${project.track}` : ''}</span>
                  <h2>{project.name}</h2>
                  {project.tagline && <p className="jd-tagline">{project.tagline}</p>}
                  <div className="row-gap">
                    {project.repo_url && <a className="btn btn-line btn-sm" href={project.repo_url} target="_blank" rel="noopener noreferrer">Code ↗</a>}
                    {project.x_post_url && <a className="btn btn-line btn-sm" href={project.x_post_url} target="_blank" rel="noopener noreferrer">Demo on X ↗</a>}
                    {project.video_url && <a className="btn btn-line btn-sm" href={project.video_url} target="_blank" rel="noopener noreferrer">Video ↗</a>}
                    {project.demo_url && <a className="btn btn-line btn-sm" href={project.demo_url} target="_blank" rel="noopener noreferrer">Live demo ↗</a>}
                  </div>
                  {project.description && <p className="jd-desc">{project.description}</p>}
                  {project.own_team && <p className="dash-banner"><span>This is your team&apos;s project. You can&apos;t score it.</span></p>}
                  <ScoreForm project={project} rubrics={queue.rubrics} open={queue.judging_open} onSaved={load} />
                </motion.article>
              )}
            </AnimatePresence>
          </div>
        ) : <p className="ws-dim">No submitted projects yet.</p>)}
      </div>
    </main>
  );
}
