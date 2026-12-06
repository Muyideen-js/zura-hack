'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { call, csv, download, range } from './lib.js';
import { PanelHead, StatusPill } from './Panels.jsx';

const day = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const ago = (v) => {
  if (!v) return 'Never';
  const m = Math.round((Date.now() - new Date(v).getTime()) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};

function useLoad(fn, args) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const key = JSON.stringify(args || {});
  const load = useCallback(async () => {
    setError('');
    try { setData(await call(fn, args)); } catch (e) { setError(e.message); }
  }, [fn, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  return { data, error, reload: load };
}

function Seg({ label, value, options, onChange }) {
  return (
    <div className="cs-seg" role="radiogroup" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  );
}

/* -------------------------------- home ------------------------------- */

export function Home({ name, goto, openEvent }) {
  const { data: d, error } = useLoad('admin_home');
  if (error) return <p className="cs-error">{error}</p>;
  if (!d) return <p className="cs-note">Loading…</p>;
  const tiles = [
    ['Accounts', d.accounts, 'people', `+${d.accounts_week} this week`],
    ['Profiles done', d.onboarded, 'people', `${d.accounts ? Math.round((d.onboarded / d.accounts) * 100) : 0}% of accounts`],
    ['Registered', d.participants, 'people', `${d.registrations} registrations`],
    ['Teams', d.teams, 'events', 'across all events'],
    ['Submitted', d.submitted, 'events', 'projects'],
    ['Newsletter', d.subscribers, 'people:newsletter', 'subscribers'],
  ];
  return (
    <>
      <PanelHead title={`Hey, ${name.split(' ')[0]}.`} intro="Everything happening on Zura Hack, at a glance." />
      <dl className="cs-tiles">
        {tiles.map(([k, v, to, sub]) => (
          <div key={k}><button type="button" onClick={() => goto(to)}><dt className="mono">{k}</dt><dd>{v}</dd><span className="mono cs-tile-sub">{sub}</span></button></div>
        ))}
      </dl>
      <div className="cs-two">
        <section className="cs-box">
          <h2 className="mono">Active hackathons</h2>
          {d.events.length ? (
            <ul className="cs-list tight">
              {d.events.map((e) => (
                <li key={e.id}>
                  <div><strong>{e.name}</strong><span className="mono">{e.starts_at ? range(e.starts_at, e.ends_at, e.timezone) : 'No dates'} · {e.registrations} registered</span></div>
                  <StatusPill status={e.status} />
                  <button type="button" className="btn btn-line btn-sm" onClick={() => openEvent(e.id)}>Open</button>
                </li>
              ))}
            </ul>
          ) : <p className="cs-note">No active hackathons. <button type="button" className="cs-link" onClick={() => goto('new')}>Host one</button></p>}
        </section>
        <section className="cs-box">
          <h2 className="mono">Newest accounts</h2>
          {d.recent.length ? (
            <ul className="cs-list tight">
              {d.recent.map((p) => (
                <li key={p.email}>
                  <div><strong>{p.name || 'No profile yet'}</strong><span className="mono">{p.username ? `@${p.username} · ` : ''}{p.email}</span></div>
                  <span className="mono cs-dim">{ago(p.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="cs-note">No accounts yet.</p>}
          <button type="button" className="cs-link" onClick={() => goto('people')}>See everyone →</button>
        </section>
      </div>
      <section className="cs-box cs-mailbar">
        <h2 className="mono">Emails</h2>
        <dl className="cs-mail">
          <div><dt>Sent</dt><dd>{d.emails.sent}</dd></div>
          <div><dt>Queued</dt><dd>{d.emails.pending}</dd></div>
          <div className={d.emails.failed ? 'bad' : ''}><dt>Failed</dt><dd>{d.emails.failed}</dd></div>
        </dl>
        <button type="button" className="btn btn-line btn-sm" onClick={() => goto('emails')}>Email log</button>
      </section>
    </>
  );
}

/* ------------------------------- people ------------------------------ */

const ROLE = { participant: 'Participant', judge: 'Judge', organizer: 'Organizer', admin: 'Admin' };

export function People({ initialTab = 'accounts' }) {
  const [tab, setTab] = useState(initialTab);
  const tabs = <div className="cs-tabs"><Seg label="List" value={tab} options={[['accounts', 'Accounts'], ['newsletter', 'Newsletter']]} onChange={setTab} /></div>;
  return tab === 'accounts' ? <Accounts tabs={tabs} /> : <Newsletter tabs={tabs} />;
}

function Accounts({ tabs }) {
  const { data: rows, error } = useLoad('admin_people');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState('');
  const shown = useMemo(() => (rows || [])
    .filter((r) => filter === 'all' || (filter === 'joined' ? r.events.length : filter === 'none' ? !r.events.length : !r.onboarded))
    .filter((r) => !q || `${r.name || ''} ${r.username || ''} ${r.email} ${r.craft || ''} ${(r.skills || []).join(' ')}`.toLowerCase().includes(q.toLowerCase())), [rows, q, filter]);
  if (error) return <p className="cs-error">{error}</p>;
  const exportRows = () => (rows || []).map((r) => ({
    name: r.name, username: r.username, email: r.email, phone: r.phone, craft: r.craft, level: r.level, skills: r.skills,
    role: r.role, profile_done: r.onboarded ? 'yes' : 'no', hackathons: r.events, submitted_projects: r.submitted,
    signed_up: r.created_at, last_seen: r.last_seen,
  }));
  return (
    <>
      <PanelHead title="People" intro={rows ? `${rows.length} accounts · ${rows.filter((r) => r.events.length).length} joined a hackathon · ${rows.filter((r) => !r.onboarded).length} without a finished profile` : 'Loading…'}>
        <button type="button" className="btn btn-line" disabled={!rows?.length} onClick={() => download('zura-hack-accounts.csv', csv(exportRows()))}>Download CSV</button>
      </PanelHead>
      {tabs}
      <div className="cs-toolbar">
        <input className="cs-input" type="search" placeholder="Search name, @username, email, skills" aria-label="Search accounts" value={q} onChange={(e) => setQ(e.target.value)} />
        <Seg label="Filter" value={filter} options={[['all', 'All'], ['joined', 'In a hackathon'], ['none', 'Not joined'], ['incomplete', 'No profile']]} onChange={setFilter} />
      </div>
      <div className="cs-table-wrap">
        <table className="cs-table">
          <thead><tr><th>Name</th><th>Email</th><th>Craft</th><th>Hackathons</th><th>Signed up</th><th>Last seen</th><th><span className="sr-only">Details</span></th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <PersonRow key={r.id} r={r} open={open === r.id} onToggle={() => setOpen(open === r.id ? '' : r.id)} />
            ))}
          </tbody>
        </table>
        {rows && !shown.length && <p className="cs-note cs-pad">No accounts{q || filter !== 'all' ? ' match' : ' yet'}.</p>}
      </div>
    </>
  );
}

function PersonRow({ r, open, onToggle }) {
  return (
    <>
      <tr className={open ? 'open' : ''}>
        <td>
          <strong>{r.name || <span className="cs-dim">No profile yet</span>}</strong>
          <span className="mono cs-sub">{r.username ? `@${r.username}` : '—'}{r.role !== 'participant' ? ` · ${ROLE[r.role]}` : ''}</span>
        </td>
        <td className="mono">{r.email}</td>
        <td>{r.craft || <span className="cs-dim">—</span>}{r.level ? <span className="mono cs-sub">{r.level}</span> : null}</td>
        <td>{r.events.length ? r.events.join(', ') : <span className="cs-dim">None</span>}</td>
        <td className="mono">{day(r.created_at)}</td>
        <td className="mono">{ago(r.last_seen)}</td>
        <td><button type="button" className="cs-link" aria-expanded={open} onClick={onToggle}>{open ? 'Less' : 'More'}</button></td>
      </tr>
      {open && (
        <tr className="cs-detail">
          <td colSpan={7}>
            <dl>
              <div><dt className="mono">Phone</dt><dd>{r.phone || '—'}</dd></div>
              <div><dt className="mono">Skills</dt><dd>{(r.skills || []).join(', ') || '—'}</dd></div>
              <div><dt className="mono">Projects submitted</dt><dd>{r.submitted}</dd></div>
              <div><dt className="mono">Email confirmed</dt><dd>{r.confirmed ? 'Yes' : 'No'}</dd></div>
              <div><dt className="mono">Role</dt><dd>{ROLE[r.role] || r.role}</dd></div>
            </dl>
          </td>
        </tr>
      )}
    </>
  );
}

function Newsletter({ tabs }) {
  const { data: rows, error } = useLoad('admin_subscribers');
  const active = (rows || []).filter((r) => !r.unsubscribed);
  if (error) return <p className="cs-error">{error}</p>;
  return (
    <>
      <PanelHead title="Newsletter" intro={rows ? `${active.length} subscribed${rows.length > active.length ? ` · ${rows.length - active.length} unsubscribed` : ''}` : 'Loading…'}>
        <button type="button" className="btn btn-line" disabled={!active.length} onClick={() => download('zura-hack-newsletter.csv', csv(active.map(({ email, name, created_at }) => ({ email, name, subscribed: created_at }))))}>Download CSV</button>
      </PanelHead>
      {tabs}
      <div className="cs-table-wrap">
        <table className="cs-table">
          <thead><tr><th>Email</th><th>Name</th><th>Subscribed</th><th>Status</th></tr></thead>
          <tbody>
            {(rows || []).map((r) => (
              <tr key={r.email}>
                <td className="mono">{r.email}</td><td>{r.name || <span className="cs-dim">—</span>}</td>
                <td className="mono">{day(r.created_at)}</td><td>{r.unsubscribed ? <span className="cs-dim">Unsubscribed</span> : 'Subscribed'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows && !rows.length && <p className="cs-note cs-pad">No subscribers yet.</p>}
      </div>
    </>
  );
}

/* ------------------------------- emails ------------------------------ */

const KINDS = { welcome: 'Welcome', team_joined: 'Teammate joined', submitted: 'Submitted', reminder: 'Deadline reminder', judge_added: 'Judge invite', results: 'Results' };

export function Emails() {
  const [status, setStatus] = useState('all');
  const { data: rows, error, reload } = useLoad('admin_emails', { p_status: status === 'all' ? null : status });
  const [msg, setMsg] = useState('');
  async function retry(id) {
    setMsg('');
    try { await call('admin_email_retry', { p_id: id }); setMsg('Queued again. It sends within a minute.'); await reload(); } catch (e) { setMsg(e.message); }
  }
  return (
    <>
      <PanelHead title="Emails" intro="Every email the site has sent, newest first. They go out automatically within a minute of being queued." />
      <div className="cs-toolbar">
        <Seg label="Status" value={status} options={[['all', 'All'], ['sent', 'Sent'], ['pending', 'Queued'], ['failed', 'Failed']]} onChange={setStatus} />
      </div>
      {msg && <p className="cs-note" role="status">{msg}</p>}
      {error ? <p className="cs-error">{error}</p> : (
        <div className="cs-table-wrap">
          <table className="cs-table">
            <thead><tr><th>Email</th><th>To</th><th>Hackathon</th><th>Status</th><th>When</th></tr></thead>
            <tbody>
              {(rows || []).map((r) => (
                <tr key={r.id}>
                  <td><strong>{KINDS[r.kind] || r.kind}</strong><span className="cs-sub">{r.subject}</span></td>
                  <td className="mono">{r.to_email}</td>
                  <td>{r.hackathon || <span className="cs-dim">—</span>}</td>
                  <td>
                    <span className={`cs-mailstate mono ${r.status}`}>{r.status === 'sending' ? 'pending' : r.status}</span>
                    {r.status === 'failed' && <><span className="cs-sub" title={r.last_error || ''}>{(r.last_error || '').slice(0, 80)}</span><button type="button" className="cs-link" onClick={() => retry(r.id)}>Retry</button></>}
                  </td>
                  <td className="mono">{ago(r.sent_at || r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows && !rows.length && <p className="cs-note cs-pad">No emails here.</p>}
          {!rows && <p className="cs-note cs-pad">Loading…</p>}
        </div>
      )}
    </>
  );
}

/* ------------------------------- staff ------------------------------- */

export function Staff() {
  const { data: d, error, reload } = useLoad('admin_staff');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('organizer');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  async function set(e, r) {
    setBusy(true); setMsg(''); setErr('');
    try {
      const res = await call('admin_set_staff', { p_email: e, p_role: r });
      setMsg(res === 'invited' ? `Invite saved. ${e} gets ${r} access when they sign up with that email.` : res === 'removed' ? 'Invite removed.' : 'Access updated.');
      setEmail('');
      await reload();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  if (error) return <p className="cs-error">{error}</p>;
  if (!d) return <p className="cs-note">Loading…</p>;
  return (
    <>
      <PanelHead title="Staff" intro="Organizers can run hackathons in this console. Admins can also add and remove staff. Everyone else gets a 404 here." />
      {d.can_manage ? (
        <form className="cs-toolbar" onSubmit={(e) => { e.preventDefault(); set(email.trim(), role); }}>
          <input className="cs-input" type="email" aria-label="Email" placeholder="teammate@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Seg label="Role" value={role} options={[['organizer', 'Organizer'], ['admin', 'Admin']]} onChange={setRole} />
          <button className="btn btn-signal" type="submit" disabled={busy || !email.trim()}>Give access</button>
        </form>
      ) : <p className="cs-note">Only admins can change who has access.</p>}
      {err && <p className="cs-error" role="alert">{err}</p>}
      {msg && <p className="cs-note" role="status">{msg}</p>}
      <section className="cs-box">
        <h2 className="mono">Team · {d.members.length}</h2>
        <ul className="cs-list tight">
          {d.members.map((m) => (
            <li key={m.id}>
              <div><strong>{m.name || m.email}{m.id === d.me && <em className="mono cs-you">You</em>}</strong><span className="mono">{m.username ? `@${m.username} · ` : ''}{m.email}</span></div>
              <span className="mono cs-role">{ROLE[m.role]}</span>
              {d.can_manage && m.id !== d.me && (
                <span className="row-gap">
                  <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => set(m.email, m.role === 'admin' ? 'organizer' : 'admin')}>{m.role === 'admin' ? 'Make organizer' : 'Make admin'}</button>
                  <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => window.confirm(`Remove console access for ${m.name || m.email}?`) && set(m.email, 'participant')}>Remove</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
      {d.invites.length > 0 && (
        <section className="cs-box">
          <h2 className="mono">Waiting to sign up · {d.invites.length}</h2>
          <ul className="cs-list tight">
            {d.invites.map((i) => (
              <li key={i.email}>
                <div><strong>{i.email}</strong><span className="mono">Invited {day(i.created_at)}</span></div>
                <span className="mono cs-role">{ROLE[i.role]}</span>
                {d.can_manage && <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={() => set(i.email, 'participant')}>Cancel</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
