'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { STAGES, call, csv, download, range, relative, stageLabel, when } from './lib.js';

const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.25, ease: [0.2, 0.7, 0.2, 1] } };

export function StatusPill({ status }) {
  return <span className={`cs-pill mono s-${status}`}><i aria-hidden="true"></i>{stageLabel(status)}</span>;
}

export function PanelHead({ title, intro, children }) {
  return (
    <header className="cs-phead">
      <div><h1>{title}</h1>{intro && <p>{intro}</p>}</div>
      {children && <div className="cs-phead-actions">{children}</div>}
    </header>
  );
}

/* ----------------------------- all events ---------------------------- */

export function Events({ events, onOpen, onNew, onChanged }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState('');

  async function run(fn, args, key) {
    setBusy(key); setError('');
    try { const id = await call(fn, args); await onChanged(fn === 'admin_duplicate_hackathon' ? id : undefined); setConfirm(''); } catch (e) { setError(e.message); }
    setBusy('');
  }

  const live = events.filter((e) => !['draft', 'completed', 'archived'].includes(e.status)).length;
  return (
    <>
      <PanelHead title="Hackathons" intro={`${events.length} total · ${live} live or upcoming · ${events.filter((e) => e.status === 'draft').length} drafts`}>
        <button type="button" className="btn btn-signal" onClick={onNew}>Host a hackathon <span aria-hidden="true">&rarr;</span></button>
      </PanelHead>
      {error && <p className="cs-error" role="alert">{error}</p>}
      {events.length ? (
        <ul className="cs-events">
          {events.map((e) => (
            <li key={e.id}>
              <button type="button" className="cs-event-main" onClick={() => onOpen(e.id)}>
                <StatusPill status={e.status} />
                <strong>{e.name}</strong>
                <span className="mono">{range(e.starts_at, e.ends_at, e.timezone)} · /{e.slug}</span>
              </button>
              <dl className="cs-event-stats">
                <div><dt className="mono">Registered</dt><dd>{e.registrations}</dd></div>
                <div><dt className="mono">Submitted</dt><dd>{e.submitted}</dd></div>
              </dl>
              <div className="cs-event-actions">
                <button type="button" className="btn btn-line btn-sm" onClick={() => onOpen(e.id)}>Manage</button>
                <button type="button" className="btn btn-line btn-sm" disabled={!!busy} onClick={() => run('admin_duplicate_hackathon', { p_id: e.id }, `dup-${e.id}`)}>{busy === `dup-${e.id}` ? 'Copying…' : 'Duplicate'}</button>
                {e.status === 'draft' && !e.registrations && (confirm === e.id ? (
                  <button type="button" className="btn btn-sm cs-danger" disabled={!!busy} onClick={() => run('admin_delete_hackathon', { p_id: e.id }, `del-${e.id}`)}>Confirm delete</button>
                ) : (
                  <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirm(e.id)}>Delete</button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="cs-empty">
          <h2>No hackathons yet.</h2>
          <p>Set up the details, schedule, teams, submission rules and judging in one place.</p>
          <button type="button" className="btn btn-signal" onClick={onNew}>Host your first hackathon <span aria-hidden="true">&rarr;</span></button>
        </div>
      )}
    </>
  );
}

/* ------------------------------ overview ----------------------------- */

export function Overview({ h, ov, onStage, goto }) {
  const [mail, setMail] = useState(null);
  const [pending, setPending] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(Date.now()); }, [h.id]);
  useEffect(() => {
    let live = true;
    call('admin_email_stats', { p_hackathon: h.id }).then((m) => live && setMail(m)).catch(() => {});
    return () => { live = false; };
  }, [h.id, ov]);

  const s = ov.stats;
  const tz = h.timezone || 'Africa/Lagos';
  const idx = STAGES.findIndex(([k]) => k === h.status);
  const milestones = [
    ['Registration opens', h.registration_opens_at], ['Registration closes', h.registration_closes_at],
    ['Kickoff', h.starts_at], ['Submissions close', h.submission_closes_at], ['Event ends', h.ends_at],
  ].filter(([, at]) => at).sort((a, b) => new Date(a[1]) - new Date(b[1]));
  const next = now && milestones.find(([, at]) => new Date(at).getTime() > now);

  async function move(status) {
    setBusy(true); setError('');
    try { await onStage(status); setPending(''); } catch (e) { setError(e.message); }
    setBusy(false);
  }

  const tiles = [
    ['Registered', s.registrations, 'participants'], ['Teams', s.teams, 'participants'], ['In a team', s.in_teams, 'participants'],
    ['Without a team', s.looking, 'participants'], ['Drafts', s.drafts, 'results'], ['Submitted', s.submitted, 'results'], ['Judges', s.judges, 'judges'],
  ];

  return (
    <>
      <section className="cs-stage" aria-labelledby="stage-h">
        <div className="cs-stage-top">
          <h2 id="stage-h" className="mono">Stage</h2>
          {next && <p><span className="mono">Next</span> {next[0]} {relative(next[1], now)} · {when(next[1], tz)}</p>}
        </div>
        <ol>
          {STAGES.map(([k, l], i) => (
            <li key={k} className={i < idx ? 'done' : i === idx ? 'now' : ''}>
              <button type="button" disabled={busy || i === idx} onClick={() => setPending(k)} aria-current={i === idx ? 'step' : undefined}>
                <span className="mono">{String(i + 1).padStart(2, '0')}</span>{l}
              </button>
            </li>
          ))}
        </ol>
        <AnimatePresence>
          {pending && (
            <motion.div {...fade} className="cs-confirm">
              <p>
                Move to <strong>{stageLabel(pending)}</strong>? {STAGES.find(([k]) => k === pending)[2]}
                {pending === 'completed' && <> This emails results to all {s.registrations} participants.</>}
                {pending === 'draft' && <> The public page will disappear.</>}
              </p>
              <div className="row-gap">
                <button type="button" className="btn btn-signal btn-sm" disabled={busy} onClick={() => move(pending)}>{busy ? 'Saving…' : 'Confirm'}</button>
                <button type="button" className="btn btn-line btn-sm" onClick={() => setPending('')}>Cancel</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {error && <p className="cs-error" role="alert">{error}</p>}
      </section>

      <dl className="cs-tiles">
        {tiles.map(([k, v, to]) => (
          <div key={k}><button type="button" onClick={() => goto(to)}><dt className="mono">{k}</dt><dd>{v}</dd></button></div>
        ))}
      </dl>

      <div className="cs-two">
        <section className="cs-box">
          <h2 className="mono">Timeline · {tz}</h2>
          {milestones.length ? (
            <ol className="cs-milestones">
              {milestones.map(([l, at]) => (
                <li key={l} className={now && new Date(at).getTime() <= now ? 'past' : ''}>
                  <span>{l}</span><span className="mono">{when(at, tz)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="cs-note">No dates yet. <button type="button" className="cs-link" onClick={() => goto('setup')}>Set the schedule</button></p>}
        </section>
        <section className="cs-box">
          <h2 className="mono">Emails</h2>
          {mail ? (
            <dl className="cs-mail">
              <div><dt>Sent</dt><dd>{mail.sent}</dd></div>
              <div><dt>Queued</dt><dd>{mail.pending}</dd></div>
              <div className={mail.failed ? 'bad' : ''}><dt>Failed</dt><dd>{mail.failed}</dd></div>
            </dl>
          ) : <p className="cs-note">Loading…</p>}
          <p className="cs-note">Welcome, teammate, submission, 24-hour reminder, judge and results emails send automatically.</p>
        </section>
      </div>
    </>
  );
}

/* ---------------------------- participants --------------------------- */

export function Participants({ h }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  useEffect(() => { setRows(null); call('admin_registrations', { p_hackathon: h.id }).then(setRows).catch((e) => setError(e.message)); }, [h.id]);
  const shown = useMemo(() => (rows || [])
    .filter((r) => filter === 'all' || (filter === 'team' ? r.team : !r.team))
    .filter((r) => !q || `${r.name} ${r.email} ${r.team || ''} ${r.role} ${r.discord_username || ''}`.toLowerCase().includes(q.toLowerCase())), [rows, q, filter]);
  if (error) return <p className="cs-error">{error}</p>;
  return (
    <>
      <PanelHead title="Participants" intro={rows ? `${rows.length} registered · ${rows.filter((r) => r.team).length} in teams` : 'Loading…'}>
        <button type="button" className="btn btn-line" disabled={!rows?.length} onClick={() => download(`${h.slug}-participants.csv`, csv(rows))}>Download CSV</button>
      </PanelHead>
      <div className="cs-toolbar">
        <input className="cs-input" type="search" placeholder="Search name, email, team" aria-label="Search participants" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="cs-seg" role="radiogroup" aria-label="Filter">
          {[['all', 'All'], ['team', 'In a team'], ['solo', 'No team']].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="cs-table-wrap">
        <table className="cs-table">
          <thead><tr><th>Name</th><th>Email</th><th>Craft</th><th>Level</th><th>Team</th><th>Discord</th><th>Joined</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.email}>
                <td><strong>{r.name}</strong></td><td className="mono">{r.email}</td><td>{r.role}</td><td>{r.level}</td>
                <td>{r.team || <span className="cs-dim">No team</span>}</td>
                <td>{r.discord_username || <span className="cs-dim">Not connected</span>}</td>
                <td className="mono">{new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows && !shown.length && <p className="cs-note cs-pad">No participants{q || filter !== 'all' ? ' match' : ' yet'}.</p>}
      </div>
    </>
  );
}

/* ------------------------------- judges ------------------------------ */

export function Judges({ h, ov, refresh }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fn, args) {
    setBusy(true); setError('');
    try { await call(fn, args); setEmail(''); await refresh(); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  const total = ov.stats.submitted;
  return (
    <>
      <PanelHead title="Judges" intro="Judges need a Zura Hack account. They get an email and score at zura.com.ng/judge once submissions close." />
      <form className="cs-toolbar" onSubmit={(e) => { e.preventDefault(); run('admin_add_judge', { p_hackathon: h.id, p_email: email }); }}>
        <input className="cs-input" type="email" aria-label="Judge email" placeholder="judge@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-signal" type="submit" disabled={busy || !email.trim()}>Add judge</button>
      </form>
      {error && <p className="cs-error" role="alert">{error}</p>}
      {ov.judges.length ? (
        <ul className="cs-list">
          {ov.judges.map((j) => (
            <li key={j.user_id}>
              <div><strong>{j.name || j.email}</strong><span className="mono">{j.email}</span></div>
              <div className="cs-progress" aria-label={`Scored ${j.scored} of ${total}`}>
                <span style={{ width: `${total ? Math.min(100, (j.scored / total) * 100) : 0}%` }}></span>
                <em className="mono">{j.scored}/{total} scored</em>
              </div>
              <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => run('admin_remove_judge', { p_hackathon: h.id, p_user: j.user_id })}>Remove</button>
            </li>
          ))}
        </ul>
      ) : <div className="cs-empty small"><p>No judges yet. Add them by email above.</p></div>}
    </>
  );
}

/* ------------------------------- results ----------------------------- */

export function Results({ h, ov, refresh, onStage }) {
  const [award, setAward] = useState(null);
  const [form, setForm] = useState({ title: 'Overall winner', position: 1, prize: '' });
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  async function run(fn, args) {
    setError('');
    try { await call(fn, args); setAward(null); await refresh(); } catch (e) { setError(e.message); }
  }
  async function publish() {
    setError('');
    try { await onStage('completed'); setConfirm(false); } catch (e) { setError(e.message); }
  }
  const published = h.status === 'completed' || h.status === 'archived';
  return (
    <>
      <PanelHead title="Results" intro="Scores are each judge's weighted total out of 100, averaged across judges." />
      {error && <p className="cs-error" role="alert">{error}</p>}
      <div className="cs-two wide-left">
        <section className="cs-box">
          <h2 className="mono">Leaderboard · {ov.leaderboard.length} projects</h2>
          {ov.leaderboard.length ? (
            <ol className="cs-board">
              {ov.leaderboard.map((p, i) => (
                <li key={p.id}>
                  <span className="mono cs-rank">{String(i + 1).padStart(2, '0')}</span>
                  <div className="cs-proj">
                    <strong>{p.name}{p.status === 'winner' && <em className="mono">Winner</em>}</strong>
                    <span className="mono">{p.team}{p.track ? ` · ${p.track}` : ''} · {p.judged} judge{p.judged === 1 ? '' : 's'}</span>
                    <span className="cs-links">
                      {p.x_post_url && <a href={p.x_post_url} target="_blank" rel="noopener noreferrer">X post ↗</a>}
                      {p.x_post_url && <XCheck p={p} onDone={refresh} />}
                      {p.repo_url && <a href={p.repo_url} target="_blank" rel="noopener noreferrer">Code ↗</a>}
                      {p.video_url && <a href={p.video_url} target="_blank" rel="noopener noreferrer">Video ↗</a>}
                      {p.demo_url && <a href={p.demo_url} target="_blank" rel="noopener noreferrer">Live ↗</a>}
                    </span>
                  </div>
                  <strong className="cs-score">{p.score ?? '—'}</strong>
                  {!published && <button type="button" className="btn btn-line btn-sm" onClick={() => { setAward(award === p.id ? null : p.id); setForm({ title: i === 0 ? 'Overall winner' : 'Runner up', position: i + 1, prize: '' }); }}>Award</button>}
                  <AnimatePresence>
                    {award === p.id && (
                      <motion.form {...fade} className="cs-award" onSubmit={(e) => { e.preventDefault(); run('admin_set_winner', { p_project: p.id, p_title: form.title, p_position: Number(form.position) || null, p_prize: form.prize }); }}>
                        <input className="cs-input" aria-label="Award title" placeholder="Overall winner" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
                        <input className="cs-input" aria-label="Position" type="number" min="1" value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))} />
                        <input className="cs-input" aria-label="Prize" placeholder="Prize" value={form.prize} onChange={(e) => setForm((f) => ({ ...f, prize: e.target.value }))} />
                        <button className="btn btn-signal btn-sm" type="submit">Save award</button>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </li>
              ))}
            </ol>
          ) : <p className="cs-note">No submitted projects yet.</p>}
        </section>
        <div className="cs-stack">
          <section className="cs-box">
            <h2 className="mono">Winners</h2>
            {ov.winners.length ? (
              <ul className="cs-list tight">
                {ov.winners.map((w) => (
                  <li key={w.id}>
                    <div><strong>{w.title}</strong><span className="mono">{w.project}{w.prize ? ` · ${w.prize}` : ''}</span></div>
                    {!published && <button type="button" className="btn btn-line btn-sm" onClick={() => run('admin_remove_winner', { p_winner: w.id })}>Remove</button>}
                  </li>
                ))}
              </ul>
            ) : <p className="cs-note">Award projects from the leaderboard.</p>}
          </section>
          <section className="cs-box cs-publish">
            {published ? <p><strong>Results are public</strong> on the event page and results emails have gone out.</p> : confirm ? (
              <>
                <p>Publish results? Winners appear on the event page, scoring closes and every participant gets a results email.</p>
                <div className="row-gap">
                  <button type="button" className="btn btn-signal btn-sm" onClick={publish}>Yes, publish</button>
                  <button type="button" className="btn btn-line btn-sm" onClick={() => setConfirm(false)}>Cancel</button>
                </div>
              </>
            ) : (
              <>
                <p>When the winners are set, publish the results.</p>
                <button type="button" className="btn btn-signal" disabled={!ov.winners.length} onClick={() => setConfirm(true)}>Publish results <span aria-hidden="true">&rarr;</span></button>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

// Whether the team's X post had the hashtag and mention, with a re-check.
function XCheck({ p, onDone }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const label = p.x_verified === true ? 'Tag ✓' : p.x_verified === false ? 'Tag missing' : 'Not checked';
  async function recheck() {
    setBusy(true); setNote('');
    try {
      const r = await call('admin_recheck_x', { p_project: p.id });
      if (r.status === 'unreachable') setNote('X did not respond');
      await onDone();
    } catch (e) { setNote(e.message); }
    setBusy(false);
  }
  return (
    <span className={`cs-xcheck mono ${p.x_verified === true ? 'ok' : p.x_verified === false ? 'bad' : ''}`}>
      {label}{p.x_media === false ? ' · no video' : ''}
      <button type="button" onClick={recheck} disabled={busy}>{busy ? 'Checking…' : 'Recheck'}</button>
      {note && <span role="status"> {note}</span>}
    </span>
  );
}
