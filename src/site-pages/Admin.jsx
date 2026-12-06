'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { supabase } from '../../lib/supabase/browser.js';
import { useParticipant } from '../hooks/useParticipant.js';

const STATUSES = [
  ['draft', 'Draft (hidden)'], ['published', 'Published'], ['registration_open', 'Registration open'], ['live', 'Live'],
  ['judging', 'Judging'], ['completed', 'Completed (results public)'], ['archived', 'Archived'],
];
const FORMATS = [['online', 'Online'], ['in_person', 'In-person'], ['both', 'Online + in-person']];
const fade = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -12 }, transition: { duration: 0.3, ease: [0.2, 0.7, 0.2, 1] } };

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message || 'Something went wrong.');
  return data;
}

// <input type="datetime-local"> works in the browser's timezone.
function toLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const fromLocal = (v) => (v ? new Date(v).toISOString() : '');

function csv(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------------------------- overview ---------------------------- */

function Overview({ h, ov, refresh }) {
  const [status, setStatus] = useState(h.status);
  const [msg, setMsg] = useState('');
  const [mail, setMail] = useState(null);
  useEffect(() => setStatus(h.status), [h.status]);
  useEffect(() => {
    let live = true;
    call('admin_email_stats', { p_hackathon: h.id }).then((m) => live && setMail(m)).catch(() => live && setMail(null));
    return () => { live = false; };
  }, [h.id, ov]);
  const s = ov.stats;
  const tiles = [
    ['Registered', s.registrations], ['Teams', s.teams], ['In a team', s.in_teams], ['Without a team', s.looking],
    ['Drafts', s.drafts], ['Submitted', s.submitted], ['Judges', s.judges],
  ];
  async function save() {
    setMsg('');
    try { await call('admin_set_status', { p_hackathon: h.id, p_status: status }); setMsg('Status saved.'); refresh(); } catch (e) { setMsg(e.message); }
  }
  return (
    <>
      <dl className="adm-stats">
        {tiles.map(([k, v]) => <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {mail && (
        <p className="mono adm-mail">
          Emails <span>{mail.sent} sent</span><span>{mail.pending} queued</span>
          <span className={mail.failed ? 'bad' : ''}>{mail.failed} failed</span>
        </p>
      )}
      <div className="ev-block adm-row">
        <div className="field">
          <label htmlFor="adm-status">Event status</label>
          <select id="adm-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <button type="button" className="btn btn-signal" onClick={save} disabled={status === h.status}>Save status</button>
        {msg && <span className="mono ws-saved" role="status">{msg}</span>}
      </div>
      <p className="ws-dim adm-note">Registration, team changes and submissions follow the dates in Settings. Status hides drafts and publishes results when set to Completed.</p>
    </>
  );
}

/* -------------------------- participants -------------------------- */

function Participants({ h }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { call('admin_registrations', { p_hackathon: h.id }).then(setRows).catch((e) => setError(e.message)); }, [h.id]);
  const shown = useMemo(() => (rows || []).filter((r) => !q || `${r.name} ${r.email} ${r.team || ''} ${r.role}`.toLowerCase().includes(q.toLowerCase())), [rows, q]);
  if (error) return <p className="rg-error">{error}</p>;
  if (!rows) return <p className="mono ws-dim">Loading…</p>;
  return (
    <>
      <div className="adm-row">
        <input className="input" type="search" placeholder="Search name, email, team" aria-label="Search participants" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn btn-line" disabled={!rows.length} onClick={() => download(`${h.slug}-participants.csv`, csv(rows))}>Download CSV</button>
      </div>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead><tr><th>Name</th><th>Email</th><th>Craft</th><th>Level</th><th>Team</th><th>Preference</th><th>Joined</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.email}>
                <td>{r.name}</td><td>{r.email}</td><td>{r.role}</td><td>{r.level}</td>
                <td>{r.team || <span className="ws-dim">—</span>}</td><td>{r.team_preference}</td>
                <td className="mono">{new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="ws-dim adm-empty">No participants{q ? ' match that search' : ' yet'}.</p>}
      </div>
    </>
  );
}

/* ----------------------------- judges ----------------------------- */

function Judges({ h, ov, refresh }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fn, args) {
    setBusy(true); setError('');
    try { await call(fn, args); setEmail(''); await refresh(); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  return (
    <>
      <form className="ev-block adm-row" onSubmit={(e) => { e.preventDefault(); run('admin_add_judge', { p_hackathon: h.id, p_email: email }); }}>
        <div className="field">
          <label htmlFor="adm-judge">Add a judge by email</label>
          <input id="adm-judge" className="input" type="email" placeholder="judge@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button className="btn btn-signal" type="submit" disabled={busy || !email.trim()}>Add judge</button>
      </form>
      <p className="ws-dim adm-note">Judges need a Zura Hack account first. They score at zura.com.ng/judge once submissions close.</p>
      <p className="rg-error" role="alert">{error}</p>
      {ov.judges.length ? (
        <ul className="adm-list">
          {ov.judges.map((j) => (
            <li key={j.user_id}>
              <div><strong>{j.name || j.email}</strong><span className="mono">{j.email} · scored {j.scored}/{ov.stats.submitted}</span></div>
              <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => run('admin_remove_judge', { p_hackathon: h.id, p_user: j.user_id })}>Remove</button>
            </li>
          ))}
        </ul>
      ) : <p className="ws-dim">No judges yet.</p>}
    </>
  );
}

/* ----------------------------- results ---------------------------- */

function Results({ h, ov, refresh }) {
  const [award, setAward] = useState(null); // project id being awarded
  const [form, setForm] = useState({ title: 'Overall winner', position: 1, prize: '' });
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  async function run(fn, args) {
    setError('');
    try { await call(fn, args); setAward(null); setConfirm(false); await refresh(); } catch (e) { setError(e.message); }
  }
  const published = h.status === 'completed' || h.status === 'archived';
  return (
    <>
      <p className="rg-error" role="alert">{error}</p>
      <h3 className="mono adm-h">Leaderboard</h3>
      <p className="ws-dim adm-note">Score is each judge&apos;s weighted total out of 100, averaged across judges.</p>
      {ov.leaderboard.length ? (
        <ol className="adm-board">
          {ov.leaderboard.map((p, i) => (
            <li key={p.id}>
              <span className="mono adm-rank">{String(i + 1).padStart(2, '0')}</span>
              <div className="adm-proj">
                <strong>{p.name}{p.status === 'winner' && <em className="ws-tag mono on">Winner</em>}</strong>
                <span className="mono">{p.team}{p.track ? ` · ${p.track}` : ''} · {p.judged} judge{p.judged === 1 ? '' : 's'}</span>
                <span className="adm-links">
                  {p.repo_url && <a href={p.repo_url} target="_blank" rel="noopener noreferrer">Code ↗</a>}
                  {p.video_url && <a href={p.video_url} target="_blank" rel="noopener noreferrer">Video ↗</a>}
                  {p.demo_url && <a href={p.demo_url} target="_blank" rel="noopener noreferrer">Demo ↗</a>}
                </span>
              </div>
              <strong className="adm-score">{p.score ?? '—'}</strong>
              <button type="button" className="btn btn-line btn-sm" onClick={() => { setAward(award === p.id ? null : p.id); setForm({ title: i === 0 ? 'Overall winner' : 'Runner up', position: i + 1, prize: '' }); }}>Award</button>
              <AnimatePresence>
                {award === p.id && (
                  <motion.form {...fade} className="adm-award" onSubmit={(e) => { e.preventDefault(); run('admin_set_winner', { p_project: p.id, p_title: form.title, p_position: Number(form.position) || null, p_prize: form.prize }); }}>
                    <input className="input" aria-label="Award title" placeholder="Overall winner" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
                    <input className="input" aria-label="Position" type="number" min="1" value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))} />
                    <input className="input" aria-label="Prize" placeholder="$1,000" value={form.prize} onChange={(e) => setForm((f) => ({ ...f, prize: e.target.value }))} />
                    <button className="btn btn-signal btn-sm" type="submit">Save award</button>
                  </motion.form>
                )}
              </AnimatePresence>
            </li>
          ))}
        </ol>
      ) : <p className="ws-dim">No submitted projects yet.</p>}

      <h3 className="mono adm-h">Winners</h3>
      {ov.winners.length ? (
        <ul className="adm-list">
          {ov.winners.map((w) => (
            <li key={w.id}>
              <div><strong>{w.title}: {w.project}</strong><span className="mono">{w.position ? `#${w.position}` : ''}{w.prize ? ` · ${w.prize}` : ''}</span></div>
              <button type="button" className="btn btn-line btn-sm" onClick={() => run('admin_remove_winner', { p_winner: w.id })}>Remove</button>
            </li>
          ))}
        </ul>
      ) : <p className="ws-dim">No winners picked yet.</p>}

      <div className="ev-block adm-publish">
        {published ? <p><strong>Results are public</strong> on the event page.</p> : confirm ? (
          <>
            <p>Publish results? Winners appear on the event page and judging closes.</p>
            <div className="row-gap">
              <button type="button" className="btn btn-signal" onClick={() => run('admin_set_status', { p_hackathon: h.id, p_status: 'completed' })}>Yes, publish</button>
              <button type="button" className="btn btn-line" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            <p>When winners are set, publish the results.</p>
            <button type="button" className="btn btn-signal" disabled={!ov.winners.length} onClick={() => setConfirm(true)}>Publish results <span aria-hidden="true">&rarr;</span></button>
          </>
        )}
      </div>
    </>
  );
}

/* ---------------------------- settings ---------------------------- */

const BLANK = { id: '', name: '', slug: '', summary: '', description: '', status: 'draft', format: 'online', timezone: 'Africa/Lagos', venue_name: '', venue_address: '', starts_at: '', ends_at: '', registration_opens_at: '', registration_closes_at: '', submission_closes_at: '', tracks: [{ name: 'Open Build', description: '', prize: '' }] };

function Settings({ h, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [tz, setTz] = useState('');

  useEffect(() => {
    setTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!h) { setForm(BLANK); return; }
    const dates = ['starts_at', 'ends_at', 'registration_opens_at', 'registration_closes_at', 'submission_closes_at'];
    setForm({
      ...BLANK,
      ...Object.fromEntries(Object.keys(BLANK).filter((k) => k !== 'tracks').map((k) => [k, dates.includes(k) ? toLocal(h[k]) : h[k] ?? ''])),
      tracks: (h.tracks || []).map((t) => ({ id: t.id, name: t.name, description: t.description || '', prize: t.prize || '' })),
    });
    setMsg(''); setError('');
  }, [h]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setTrack = (i, k) => (e) => setForm((f) => ({ ...f, tracks: f.tracks.map((t, j) => (j === i ? { ...t, [k]: e.target.value } : t)) }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setError(''); setMsg('');
    const dates = ['starts_at', 'ends_at', 'registration_opens_at', 'registration_closes_at', 'submission_closes_at'];
    const payload = { ...form, ...Object.fromEntries(dates.map((k) => [k, fromLocal(form[k])])) };
    try {
      const id = await call('admin_save_hackathon', { p: payload });
      setMsg(h ? 'Saved.' : 'Hackathon created.');
      await onSaved(id);
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  const field = (k, label, props = {}) => (
    <div className="field">
      <label htmlFor={`hs-${k}`}>{label}</label>
      <input id={`hs-${k}`} className="input" value={form[k]} onChange={set(k)} {...props} />
    </div>
  );

  return (
    <form className="adm-settings" onSubmit={save}>
      <div className="adm-cols">
        {field('name', 'Name', { placeholder: 'Zura Hack: Lagos Edition', required: true })}
        {field('slug', 'URL slug', { placeholder: 'lagos-edition', pattern: '[a-z0-9]+(-[a-z0-9]+)*', required: true })}
      </div>
      {field('summary', 'One-line summary', { maxLength: 160 })}
      <div className="field">
        <label htmlFor="hs-description">Description</label>
        <textarea id="hs-description" className="input" rows={3} value={form.description} onChange={set('description')} />
      </div>
      <div className="adm-cols">
        <div className="field">
          <label htmlFor="hs-status">Status</label>
          <select id="hs-status" className="input" value={form.status} onChange={set('status')}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <div className="field">
          <label htmlFor="hs-format">Format</label>
          <select id="hs-format" className="input" value={form.format} onChange={set('format')}>{FORMATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
      </div>
      {form.format !== 'online' && <div className="adm-cols">{field('venue_name', 'Venue')}{field('venue_address', 'Venue address')}</div>}
      <p className="mono ws-dim">Times below are in your timezone ({tz}).</p>
      <div className="adm-cols">
        {field('registration_opens_at', 'Registration opens', { type: 'datetime-local' })}
        {field('registration_closes_at', 'Registration closes', { type: 'datetime-local' })}
        {field('starts_at', 'Kickoff', { type: 'datetime-local' })}
        {field('ends_at', 'Event ends', { type: 'datetime-local' })}
        {field('submission_closes_at', 'Submissions close', { type: 'datetime-local' })}
      </div>
      <h3 className="mono adm-h">Tracks</h3>
      {form.tracks.map((t, i) => (
        <div className="adm-track" key={t.id || i}>
          <input className="input" aria-label="Track name" placeholder="Track name" value={t.name} onChange={setTrack(i, 'name')} />
          <input className="input" aria-label="Track description" placeholder="Short description" value={t.description} onChange={setTrack(i, 'description')} />
          <input className="input" aria-label="Prize" placeholder="Prize" value={t.prize} onChange={setTrack(i, 'prize')} />
          <button type="button" className="ws-x" aria-label="Remove track" onClick={() => setForm((f) => ({ ...f, tracks: f.tracks.filter((_, j) => j !== i) }))}>&times;</button>
        </div>
      ))}
      <button type="button" className="btn btn-line btn-sm" onClick={() => setForm((f) => ({ ...f, tracks: [...f.tracks, { name: '', description: '', prize: '' }] }))}>Add track</button>
      <p className="rg-error" role="alert">{error}</p>
      <div className="row-gap">
        <button className="btn btn-signal" type="submit" disabled={busy}>{busy ? 'Saving…' : h ? 'Save changes' : 'Create hackathon'} <span aria-hidden="true">&rarr;</span></button>
        {msg && <span className="mono ws-saved" role="status">{msg}</span>}
      </div>
    </form>
  );
}

/* ------------------------------ page ------------------------------ */

export default function Admin() {
  const { loading, user } = useParticipant();
  const [staff, setStaff] = useState(null);
  const [events, setEvents] = useState([]);
  const [id, setId] = useState('');
  const [ov, setOv] = useState(null);
  const [tab, setTab] = useState('overview');
  const [error, setError] = useState('');

  const loadEvents = useCallback(async (select) => {
    const list = await call('admin_hackathons');
    setEvents(list);
    setId((cur) => select || cur || list[0]?.id || 'new');
  }, []);

  useEffect(() => {
    if (loading || !user) return;
    supabase.rpc('is_staff').then(({ data }) => {
      setStaff(!!data);
      if (data) loadEvents().catch((e) => setError(e.message));
    });
  }, [loading, user, loadEvents]);

  const h = events.find((e) => e.id === id);
  const refresh = useCallback(async () => {
    if (!h) return;
    try { setOv(await call('admin_overview', { p_hackathon: h.id })); } catch (e) { setError(e.message); }
  }, [h]);
  useEffect(() => { setOv(null); refresh(); }, [refresh]);

  if (loading || (user && staff === null)) return <main id="main" className="adm"><div className="shell"><p className="mono dash-wait">Loading…</p></div></main>;
  if (!user || !staff) {
    return (
      <main id="main" className="adm">
        <div className="shell dash-empty">
          <span className="mono">Organizer console</span>
          <h1>Organizer access only.</h1>
          <Link className="btn btn-signal" href={user ? '/dashboard' : '/auth?next=/admin'}>{user ? 'Back to dashboard' : 'Sign in'} <span aria-hidden="true">&rarr;</span></Link>
        </div>
      </main>
    );
  }

  const tabs = h ? [['overview', 'Overview'], ['participants', 'Participants'], ['judges', 'Judges'], ['results', 'Results'], ['settings', 'Settings']] : [['settings', 'New hackathon']];
  const current = h ? tab : 'settings';
  const afterSave = async (newId) => { await loadEvents(newId); await refresh(); };

  return (
    <main id="main" className="adm">
      <div className="shell">
        <header className="ws-head">
          <Reveal now className="ev-crumbs mono"><Link href="/dashboard">Dashboard</Link><span>/</span><span>Organizer console</span></Reveal>
          <div className="ev-title-row">
            <Words now as="h1" className="ev-title" text="Organizer *console.*" />
            <div className="row-gap">
              <select className="input adm-pick" aria-label="Hackathon" value={id} onChange={(e) => { setId(e.target.value); setTab('overview'); }}>
                {events.map((e) => <option key={e.id} value={e.id}>{e.name}{e.status === 'draft' ? ' (draft)' : ''}</option>)}
                <option value="new">+ New hackathon</option>
              </select>
              {h && h.status !== 'draft' && <Link className="btn btn-line btn-sm" href={`/hackathon/${h.slug}`}>View page</Link>}
            </div>
          </div>
        </header>
        {error && <p className="rg-error" role="alert">{error}</p>}

        <div className="ws-tabs adm-tabs" role="tablist" aria-label="Sections">
          {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={current === k} className={current === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.section key={`${id}-${current}`} {...fade} className="adm-body">
            {current === 'settings' ? <Settings h={h} onSaved={afterSave} /> : !ov ? <p className="mono ws-dim">Loading…</p> : (
              <>
                {current === 'overview' && <Overview h={h} ov={ov} refresh={() => loadEvents(h.id).then(refresh)} />}
                {current === 'participants' && <Participants h={h} />}
                {current === 'judges' && <Judges h={h} ov={ov} refresh={refresh} />}
                {current === 'results' && <Results h={h} ov={ov} refresh={() => loadEvents(h.id).then(refresh)} />}
              </>
            )}
          </motion.section>
        </AnimatePresence>
      </div>
    </main>
  );
}
