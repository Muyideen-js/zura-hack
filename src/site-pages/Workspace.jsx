'use client';

import { useCallback, useEffect, useState } from 'react';
import CommunityCard from '../components/site/CommunityCard.jsx';
import DiscordCard from '../components/site/DiscordCard.jsx';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { buildPhase, formatWhen, useNow } from '../components/site/EventLive.jsx';
import { supabase } from '../../lib/supabase/browser.js';
import { useParticipant } from '../hooks/useParticipant.js';

const EASE = [0.2, 0.7, 0.2, 1];
const fade = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -12 }, transition: { duration: 0.3, ease: EASE } };

// Run a Supabase RPC and surface the database's error message.
async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message || 'Something went wrong. Try again.');
  return data;
}

function Copy({ text, label }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-line btn-sm" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); }}>
      {done ? 'Copied' : label}
    </button>
  );
}

/* ------------------------------ team ------------------------------ */

const cap = (ws) => ws.hackathon.max_team_size || 4;
const minSize = (ws) => ws.hackathon.min_team_size || 1;

function teamRule(ws) {
  const max = cap(ws); const min = minSize(ws);
  if (max === 1) return 'This hackathon is solo only. Create your one-person team to start.';
  if (min === 1) return `Build with up to ${max - 1} teammate${max - 1 === 1 ? '' : 's'}, or go solo as a team of one.`;
  return `Teams need ${min}${max > min ? ` to ${max}` : ''} members to submit. Create a team or join one.`;
}

function NoTeam({ ws, me, onChange }) {
  const [tab, setTab] = useState('create');
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [teams, setTeams] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const join = new URLSearchParams(window.location.search).get('join');
    if (join) { setCode(join); setTab('join'); }
  }, []);

  useEffect(() => {
    if (tab !== 'open' || teams) return;
    call('open_teams', { p_hackathon: ws.hackathon.id }).then(setTeams).catch((e) => setError(e.message));
  }, [tab, teams, ws.hackathon.id]);

  async function run(fn, args) {
    setBusy(true); setError('');
    try { await call(fn, args); await onChange(); } catch (e) { setError(e.message); }
    setBusy(false);
  }

  const tabs = [['create', 'Create'], ['join', 'Join with code'], ['open', 'Open teams']];
  return (
    <>
      <p className="ws-lede">{teamRule(ws)}</p>
      <div className="ws-tabs" role="tablist" aria-label="Team options">
        {tabs.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setError(''); }}>{l}</button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} {...fade}>
          {tab === 'create' && (
            <form className="ws-form" onSubmit={(e) => { e.preventDefault(); run('create_team', { p_hackathon: ws.hackathon.id, p_name: name, p_open: open }); }}>
              <div className="field">
                <label htmlFor="team-name">Team name</label>
                <input id="team-name" className="input" maxLength={40} placeholder="Night Shift" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <label className="agree">
                <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} />
                <span className="ck-box" aria-hidden="true"></span>
                <span>List my team so builders looking for a team can join.</span>
              </label>
              <div className="row-gap">
                <button className="btn btn-signal" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create team'} <span aria-hidden="true">&rarr;</span></button>
                {minSize(ws) === 1 && <button className="btn btn-line" type="button" disabled={busy} onClick={() => run('create_team', { p_hackathon: ws.hackathon.id, p_name: `${(me || 'Solo').split(' ')[0]}'s team`, p_open: false })}>Go solo</button>}
              </div>
            </form>
          )}
          {tab === 'join' && (
            <form className="ws-form" onSubmit={(e) => { e.preventDefault(); run('join_team', { p_code: code }); }}>
              <div className="field">
                <label htmlFor="team-code">Invite code</label>
                <input id="team-code" className="input mono-input" autoComplete="off" placeholder="a1b2c3d4e5" value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
              <button className="btn btn-signal" type="submit" disabled={busy || !code.trim()}>{busy ? 'Joining…' : 'Join team'} <span aria-hidden="true">&rarr;</span></button>
            </form>
          )}
          {tab === 'open' && (
            <div className="ws-open">
              {teams === null ? <p className="mono ws-dim">Loading teams…</p> : teams.length ? (
                <ul>
                  {teams.map((t) => (
                    <li key={t.id}>
                      <div><strong>{t.name}</strong><span className="mono">{t.members}/{cap(ws)} · {t.crafts?.join(', ') || 'Builders'}</span></div>
                      <button type="button" className="btn btn-signal btn-sm" disabled={busy} onClick={() => run('join_open_team', { p_team: t.id })}>Join</button>
                    </li>
                  ))}
                </ul>
              ) : <p className="ws-dim">No open teams yet. Create one and tick “List my team”.</p>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="rg-error" role="alert">{error}</p>
    </>
  );
}

function TeamView({ ws, onChange }) {
  const team = ws.team;
  const locked = !ws.build_open;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(team.name);
  const [open, setOpen] = useState(team.is_open);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => { setLink(`${window.location.origin}/dashboard/${ws.hackathon.slug}?join=${team.invite_code}`); }, [ws.hackathon.slug, team.invite_code]);

  async function run(fn, args) {
    setBusy(true); setError('');
    try { await call(fn, args); setEditing(false); setConfirmLeave(false); await onChange(); } catch (e) { setError(e.message); }
    setBusy(false);
  }

  return (
    <>
      <div className="ws-team-head">
        <h3>{team.name}</h3>
        <span className="mono ws-dim">{team.members.length}/{cap(ws)} · {team.is_open ? 'Open to new members' : 'Invite only'}</span>
      </div>

      <ul className="ws-members">
        {team.members.map((m) => (
          <li key={m.user_id}>
            <span className="ws-avatar" aria-hidden="true">{m.name.slice(0, 1).toUpperCase()}</span>
            <div><strong>{m.name}{m.is_me && <em className="mono"> You</em>}</strong><span className="mono">{[m.craft, m.level].filter(Boolean).join(' · ') || 'Builder'}</span></div>
            {m.is_lead && <span className="ws-tag mono">Lead</span>}
            {team.is_lead && !m.is_me && !locked && (
              <button type="button" className="ws-x" aria-label={`Remove ${m.name}`} disabled={busy} onClick={() => run('remove_member', { p_team: team.id, p_user: m.user_id })}>&times;</button>
            )}
          </li>
        ))}
      </ul>

      {!locked && team.members.length < minSize(ws) && (
        <p className="ws-warn mono">Add {minSize(ws) - team.members.length} more member{minSize(ws) - team.members.length === 1 ? '' : 's'} to submit.</p>
      )}
      {!locked && team.members.length < cap(ws) && (
        <div className="ws-invite">
          <span className="mono">Invite teammates</span>
          <code>{team.invite_code}</code>
          <div className="row-gap"><Copy text={link} label="Copy invite link" /><Copy text={team.invite_code} label="Copy code" /></div>
        </div>
      )}

      {locked ? <p className="ws-dim">Teams are locked after the submission deadline.</p> : (
        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.form key="edit" {...fade} className="ws-form" onSubmit={(e) => { e.preventDefault(); run('update_team', { p_team: team.id, p_name: name, p_open: open, p_new_code: false }); }}>
              <div className="field">
                <label htmlFor="team-rename">Team name</label>
                <input id="team-rename" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <label className="agree">
                <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} />
                <span className="ck-box" aria-hidden="true"></span>
                <span>List my team so builders looking for a team can join.</span>
              </label>
              <div className="row-gap">
                <button className="btn btn-signal btn-sm" type="submit" disabled={busy}>Save</button>
                <button className="btn btn-line btn-sm" type="button" disabled={busy} onClick={() => run('update_team', { p_team: team.id, p_name: team.name, p_open: team.is_open, p_new_code: true })}>New invite code</button>
                <button className="btn btn-line btn-sm" type="button" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </motion.form>
          ) : confirmLeave ? (
            <motion.div key="leave" {...fade} className="ws-confirm">
              <p>{team.members.length === 1 ? 'You are the only member. Leaving deletes the team and its project.' : 'Leave this team? You can join another one after.'}</p>
              <div className="row-gap">
                <button type="button" className="btn btn-signal btn-sm" disabled={busy} onClick={() => run('leave_team', { p_team: team.id })}>Yes, leave</button>
                <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirmLeave(false)}>Cancel</button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="actions" {...fade} className="row-gap">
              {team.is_lead && <button type="button" className="btn btn-line btn-sm" onClick={() => setEditing(true)}>Team settings</button>}
              <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirmLeave(true)}>Leave team</button>
            </motion.div>
          )}
        </AnimatePresence>
      )}
      <p className="rg-error" role="alert">{error}</p>
    </>
  );
}

/* ----------------------------- project ---------------------------- */

const EMPTY = { name: '', tagline: '', description: '', repo_url: '', demo_url: '', video_url: '', x_post_url: '', track_id: '' };

function ProjectPanel({ ws, now, onChange }) {
  const project = ws.project;
  const tracks = ws.hackathon.tracks || [];
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    setForm(project ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, project[k] || ''])) : EMPTY);
  }, [project]);

  if (!ws.team) return <p className="ws-dim">Create or join a team first. Your team shares one project.</p>;

  const locked = !ws.build_open;
  const submitted = project && ['submitted', 'under_review', 'winner'].includes(project.status);
  const beforeKickoff = now !== null && ws.hackathon.starts_at && now < new Date(ws.hackathon.starts_at).getTime();
  const set = (k) => (e) => { setSaved(''); setForm((f) => ({ ...f, [k]: e.target.value })); };
  const fields = ws.hackathon.fields || { tagline: 'required', description: 'required', repo: 'required', video: 'required', demo: 'optional' };
  const show = (k) => fields[k] !== 'off';
  const opt = (k, extra) => (fields[k] === 'optional' ? <span className="opt">optional{extra ? `, ${extra}` : ''}</span> : extra ? <span className="opt">{extra}</span> : null);
  const mins = ws.hackathon.video_max_minutes;
  const tag = ws.hackathon.x_hashtag || 'zurahack';
  const handle = ws.hackathon.x_handle || 'zura_hack';
  const xText = [form.name.trim() && `${form.name.trim()}${form.tagline.trim() ? `: ${form.tagline.trim()}` : ''}`, `Built at ${ws.hackathon.name}.`, `#${tag} @${handle}`].filter(Boolean).join('\n\n');
  const xIntent = `https://x.com/intent/post?text=${encodeURIComponent(xText)}`;
  const xState = project?.x_post_url && project.x_post_url === form.x_post_url
    ? project.x_verified === true ? ['ok', 'Checked: tag and mention found'] : project.x_verified === false ? ['bad', `Missing #${tag} or @${handle}`] : project.x_checked_at ? ['wait', "X didn't respond, we'll check again"] : null
    : null;

  async function save(submit) {
    setBusy(submit ? 'submit' : 'save'); setError(''); setSaved('');
    try {
      await call('save_project', { p_team: ws.team.id, p: form, p_submit: submit });
      await onChange();
      setSaved(submit || submitted ? 'Submitted. You can keep editing until the deadline.' : 'Draft saved.');
    } catch (e) { setError(e.message); }
    setBusy('');
  }

  if (locked) {
    return project ? (
      <div className="ws-readonly">
        <span className={`ws-tag mono ${submitted ? 'on' : ''}`}>{submitted ? 'Submitted' : 'Not submitted'}</span>
        <h3>{project.name}</h3>
        {project.tagline && <p>{project.tagline}</p>}
        <div className="row-gap">
          {project.repo_url && <a className="link-arrow mono" href={project.repo_url} target="_blank" rel="noopener noreferrer">Code ↗</a>}
          {project.demo_url && <a className="link-arrow mono" href={project.demo_url} target="_blank" rel="noopener noreferrer">Demo ↗</a>}
          {project.video_url && <a className="link-arrow mono" href={project.video_url} target="_blank" rel="noopener noreferrer">Video ↗</a>}
          {project.x_post_url && <a className="link-arrow mono" href={project.x_post_url} target="_blank" rel="noopener noreferrer">X post ↗</a>}
        </div>
        <p className="ws-dim">Submissions are closed.</p>
      </div>
    ) : <p className="ws-dim">Submissions are closed. Your team did not submit a project.</p>;
  }

  return (
    <form className="ws-form" onSubmit={(e) => { e.preventDefault(); save(true); }} noValidate>
      {ws.hackathon.submission_note && <p className="ws-note">{ws.hackathon.submission_note}</p>}
      <div className="ws-proj-status">
        <span className={`ws-tag mono ${submitted ? 'on' : ''}`}>{submitted ? 'Submitted' : project ? 'Draft' : 'Not started'}</span>
        {submitted && project.submitted_at && <span className="mono ws-dim">First submitted {formatWhen(project.submitted_at, ws.hackathon.timezone)}</span>}
      </div>
      <div className="field">
        <label htmlFor="p-name">Project name</label>
        <input id="p-name" className="input" maxLength={60} placeholder="FarmPrice" value={form.name} onChange={set('name')} />
      </div>
      {show('tagline') && (
        <div className="field">
          <label htmlFor="p-tagline">One-line description {opt('tagline', `${form.tagline.length}/120`)}</label>
          <input id="p-tagline" className="input" maxLength={120} placeholder="Market prices for farmers over SMS" value={form.tagline} onChange={set('tagline')} />
        </div>
      )}
      {tracks.length > 1 && (
        <div className="field">
          <label htmlFor="p-track">Track</label>
          <select id="p-track" className="input" value={form.track_id} onChange={set('track_id')}>
            <option value="">Pick a track</option>
            {tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      )}
      {show('description') && (
        <div className="field">
          <label htmlFor="p-desc">What it does and how you built it {opt('description')}</label>
          <textarea id="p-desc" className="input" rows={5} maxLength={4000} placeholder="The problem, your solution, the stack and what's next." value={form.description} onChange={set('description')} />
        </div>
      )}
      {show('x_post') && (
        <div className="field ws-xpost">
          <label htmlFor="p-x">Demo post on X {opt('x_post')}</label>
          <ol className="ws-x-steps">
            <li><span className="mono">01</span><span>Record a demo video{mins ? `, ${mins} minute${mins === 1 ? '' : 's'} or less` : ''}.</span></li>
            <li><span className="mono">02</span><span>Post it on X with <strong>#{tag}</strong> and tag <strong>@{handle}</strong>. Keep the post public.</span></li>
            <li><span className="mono">03</span><span>Paste the link to your post here.</span></li>
          </ol>
          <a className="link-arrow mono ws-x-open" href={xIntent} target="_blank" rel="noopener noreferrer">Start the post on X ↗</a>
          <input id="p-x" className="input" type="url" placeholder={`https://x.com/yourname/status/…`} value={form.x_post_url} onChange={set('x_post_url')} aria-describedby="p-x-help" />
          <p id="p-x-help" className="ws-dim mono">{xState ? <span className={`ws-x-state ${xState[0]}`}>{xState[1]}</span> : 'We check the post for the hashtag and the tag when you submit.'}</p>
        </div>
      )}
      {show('repo') && (
        <div className="field">
          <label htmlFor="p-repo">Code repository {opt('repo')}</label>
          <input id="p-repo" className="input" type="url" placeholder="https://github.com/you/project" value={form.repo_url} onChange={set('repo_url')} />
        </div>
      )}
      {show('video') && (
        <div className="field">
          <label htmlFor="p-video">Demo video link {opt('video', mins && !show('x_post') ? `${mins} minute${mins === 1 ? '' : 's'} or less` : '')}</label>
          <input id="p-video" className="input" type="url" placeholder="https://youtu.be/…" value={form.video_url} onChange={set('video_url')} />
        </div>
      )}
      {show('demo') && (
        <div className="field">
          <label htmlFor="p-demo">Live link {opt('demo')}</label>
          <input id="p-demo" className="input" type="url" placeholder="https://your-app.com" value={form.demo_url} onChange={set('demo_url')} />
        </div>
      )}
      <p className="rg-error" role="alert">{error}</p>
      {saved && <p className="mono ws-saved" role="status">{saved}</p>}
      <div className="row-gap">
        {submitted ? (
          <button className="btn btn-signal" type="submit" disabled={!!busy}>{busy ? 'Saving…' : 'Save changes'} <span aria-hidden="true">&rarr;</span></button>
        ) : (
          <>
            <button className="btn btn-line" type="button" disabled={!!busy} onClick={() => save(false)}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button>
            <button className="btn btn-signal" type="submit" disabled={!!busy || beforeKickoff}>{busy === 'submit' ? 'Submitting…' : 'Submit project'} <span aria-hidden="true">&rarr;</span></button>
          </>
        )}
      </div>
      {beforeKickoff && <p className="mono ws-dim">Submissions open at kickoff, {formatWhen(ws.hackathon.starts_at, ws.hackathon.timezone)}. You can save a draft now.</p>}
    </form>
  );
}

/* ---------------------------- workspace --------------------------- */

export default function Workspace({ slug }) {
  const now = useNow();
  const { loading, user, profile, onboarded } = useParticipant();
  const [ws, setWs] = useState(undefined);
  const [discordRequired, setDiscordRequired] = useState(null); // hackathon id, when submitting needs Discord
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setWs(await call('my_workspace', { p_slug: slug })); } catch (e) { setError(e.message); setWs(null); }
  }, [slug]);

  useEffect(() => {
    if (loading) return;
    if (!user) { setWs(null); return; }
    supabase.rpc('claim_my_registrations').then(load);
  }, [loading, user, load]);

  useEffect(() => {
    let live = true;
    supabase.from('hackathons').select('id,discord_required').eq('slug', slug).maybeSingle()
      .then(({ data }) => { if (live) setDiscordRequired(data?.discord_required ? data.id : null); });
    return () => { live = false; };
  }, [slug]);

  if (loading || ws === undefined) return <main id="main" className="ws"><div className="shell"><p className="mono dash-wait">Loading workspace…</p></div></main>;

  const here = `/dashboard/${slug}`;
  if (!user || !ws || !ws.registered) {
    const signup = !user ? `/auth?next=${encodeURIComponent(here + (typeof window !== 'undefined' ? window.location.search : ''))}` : null;
    return (
      <main id="main" className="ws">
        <div className="shell dash-empty">
          <span className="mono">Workspace</span>
          <h1>{!user ? 'Sign up to open your workspace.' : !ws ? 'Hackathon not found.' : 'Join this hackathon first.'}</h1>
          {error && <p className="rg-error">{error}</p>}
          <div className="row-gap">
            {!user && <Link className="btn btn-signal" href={signup}>Sign up <span aria-hidden="true">&rarr;</span></Link>}
            {user && ws && !onboarded && <Link className="btn btn-signal" href={`/profile?next=${encodeURIComponent(`/hackathon/${slug}`)}`}>Finish profile <span aria-hidden="true">&rarr;</span></Link>}
            {user && ws && onboarded && <Link className="btn btn-signal" href={`/hackathon/${slug}`}>Go to event page <span aria-hidden="true">&rarr;</span></Link>}
            {user && !ws && <Link className="btn btn-line" href="/dashboard">Back to dashboard</Link>}
          </div>
        </div>
      </main>
    );
  }

  const h = ws.hackathon;
  const phase = buildPhase(h, now);

  return (
    <main id="main" className="ws">
      <div className="shell">
        <header className="ws-head">
          <Reveal now className="ev-crumbs mono"><Link href="/dashboard">Dashboard</Link><span>/</span><span>{h.name}</span></Reveal>
          <div className="ev-title-row">
            <Words now as="h1" className="ev-title" text={h.name} />
            <span className={`ev-status mono ${phase.tone}`}>{phase.tone === 'live' && <i aria-hidden="true"></i>}{phase.label || '…'}</span>
          </div>
          <Reveal now as="p" className="ev-summary" delay={0.2}>
            Submission deadline: <strong>{formatWhen(h.submission_closes_at, h.timezone)}</strong> · <Link href={`/hackathon/${h.slug}`}>Event page</Link>
          </Reveal>
        </header>

        {discordRequired && <DiscordCard hackathonId={discordRequired} required className="ws-discord" />}
        <CommunityCard url={h.community_url} />

        <div className="ws-grid">
          <Reveal now as="section" className="ev-block" delay={0.25} aria-labelledby="ws-team-h">
            <h2 id="ws-team-h" className="ev-label mono"><span>[01]</span> Team</h2>
            {ws.team ? <TeamView ws={ws} onChange={load} /> : ws.build_open ? <NoTeam ws={ws} me={profile?.display_name} onChange={load} /> : <p className="ws-dim">Teams are locked after the submission deadline.</p>}
          </Reveal>
          <Reveal now as="section" className="ev-block" delay={0.32} aria-labelledby="ws-project-h">
            <h2 id="ws-project-h" className="ev-label mono"><span>[02]</span> Project</h2>
            <ProjectPanel ws={ws} now={now} onChange={load} />
          </Reveal>
        </div>
      </div>
    </main>
  );
}
