import Link from 'next/link';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { EventClock, EventStatus, EventTimeline } from '../components/site/EventLive.jsx';
import EntryPanel from '../components/site/EntryPanel.jsx';

const FORMATS = { online: 'Online', in_person: 'In-person', both: 'Online + in-person' };

function fmt(value, timezone, options) {
  return new Intl.DateTimeFormat('en-NG', { timeZone: timezone, ...options }).format(new Date(value));
}

function tzLabel(timezone) {
  return timezone === 'Africa/Lagos' ? 'WAT' : timezone;
}

function ProjectLinks({ p }) {
  return (
    <span className="ev-proj-links mono">
      {p.demo_url && <a href={p.demo_url} target="_blank" rel="noopener noreferrer">Demo ↗</a>}
      {p.x_post_url && <a href={p.x_post_url} target="_blank" rel="noopener noreferrer">Demo on X ↗</a>}
      {p.video_url && <a href={p.video_url} target="_blank" rel="noopener noreferrer">Video ↗</a>}
      {p.repo_url && <a href={p.repo_url} target="_blank" rel="noopener noreferrer">Code ↗</a>}
    </span>
  );
}

function teamSize(min = 1, max = 4) {
  if (max === 1) return 'Solo only';
  if (min === max) return `Teams of ${max}`;
  if (min === 1) return `Solo or teams up to ${max}`;
  return `${min} to ${max} builders`;
}

function submissionText(fields = {}, mins, tag = 'zurahack', handle = 'zura_hack') {
  const f = { tagline: 'required', description: 'required', repo: 'required', video: 'required', demo: 'optional', x_post: 'off', ...fields };
  const parts = [
    f.repo === 'required' && 'code repo',
    f.x_post === 'required' && `demo video posted on X${mins ? ` (${mins} min max)` : ''} with #${tag}, tagging @${handle}`,
    f.video === 'required' && `demo video${mins ? ` (${mins} min max)` : ''}`,
    f.demo === 'required' && 'live link',
    f.description === 'required' && 'write-up',
  ].filter(Boolean);
  if (!parts.length) return 'Project name and details';
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return text[0].toUpperCase() + text.slice(1);
}

// One rule per line; leading bullets or numbers are dropped.
const ruleLines = (rules) => (rules || '').split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);

export default function Hackathon({ event, discord = false, criteria = [], showcase = { projects: [], winners: [] } }) {
  const tz = event.timezone || 'Africa/Lagos';
  const tracks = [...(event.tracks || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const prize = event.prize_pool || tracks.find((t) => t.prize)?.prize || 'TBA';
  const rules = ruleLines(event.rules);
  const faqs = (event.faqs || []).filter((f) => f.q);
  // Optional sections are numbered in the order they appear.
  let section = 4;
  const num = () => `[${String(++section).padStart(2, '0')}]`;
  const dates = event.starts_at && event.ends_at
    ? `${fmt(event.starts_at, tz, { day: 'numeric', month: 'short' })} – ${fmt(event.ends_at, tz, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : 'TBA';

  const phases = [
    { label: 'Registration opens', at: event.registration_opens_at },
    { label: 'Kickoff', at: event.starts_at },
    { label: 'Registration closes', at: event.registration_closes_at },
    { label: 'Submissions close', at: event.submission_closes_at },
    { label: 'Event ends', at: event.ends_at },
  ]
    .filter((p) => p.at)
    .sort((a, b) => new Date(a.at) - new Date(b.at))
    // Milestones at the same moment share one row.
    .reduce((rows, p) => {
      const last = rows[rows.length - 1];
      if (last && new Date(last.at).getTime() === new Date(p.at).getTime()) last.labels.push(p.label);
      else rows.push({ at: p.at, labels: [p.label] });
      return rows;
    }, [])
    .map((p) => ({ ...p, when: fmt(p.at, tz, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) }))
    .concat({ at: null, labels: ['Winners announced'], when: 'After judging' });

  const facts = [
    ['Team size', teamSize(event.min_team_size, event.max_team_size)],
    ['Submission', submissionText(event.submission_fields, event.video_max_minutes, event.x_hashtag, event.x_handle)],
    ['Judging', criteria.length ? criteria.map((c) => c.name).join(', ') : 'Announced before kickoff'],
    ['Cost', 'Free to join'],
  ];

  return (
    <main id="main" className="ev">
      <div className="shell">
        <header className="ev-head">
          <Reveal now className="ev-crumbs mono">
            <Link href="/hackathon">Hackathons</Link><span>/</span><span>{event.name}</span>
          </Reveal>
          <div className="ev-title-row">
            <Words now as="h1" className="ev-title" text={event.name} />
            <Reveal now delay={0.2}><EventStatus status={event.status} opensAt={event.registration_opens_at} closesAt={event.registration_closes_at} startsAt={event.starts_at} endsAt={event.ends_at} /></Reveal>
          </div>
          {event.summary && <Reveal now as="p" className="ev-summary" delay={0.2}>{event.summary}</Reveal>}
        </header>

        <Reveal now as="dl" className="ev-spec" delay={0.3}>
          <div><dt className="mono">Format</dt><dd>{FORMATS[event.format] || 'TBA'}</dd></div>
          <div><dt className="mono">Dates</dt><dd>{dates}</dd></div>
          <div><dt className="mono">Prize pool</dt><dd>{prize}</dd></div>
          <div><dt className="mono">Timezone</dt><dd>{tzLabel(tz)}</dd></div>
        </Reveal>

        <div className="ev-grid">
          <div className="ev-main">
            {showcase.winners.length > 0 && (
              <section className="ev-block ev-winners" aria-labelledby="ev-win-h">
                <h2 id="ev-win-h" className="ev-label mono"><span>[★]</span> Winners</h2>
                <ol>
                  {showcase.winners.map((w, i) => (
                    <Reveal as="li" key={`${w.title}-${w.project}`} delay={i * 0.08}>
                      <span className="mono">{w.title}{w.prize ? ` · ${w.prize}` : ''}</span>
                      <h3>{w.project}</h3>
                      <p>{w.tagline}</p>
                      <span className="mono ev-team">{w.team}</span>
                      <ProjectLinks p={w} />
                    </Reveal>
                  ))}
                </ol>
              </section>
            )}

            <section className="ev-block" aria-labelledby="ev-clock-h">
              <h2 id="ev-clock-h" className="ev-label mono"><span>[01]</span> Clock</h2>
              <EventClock startsAt={event.starts_at} endsAt={event.ends_at} />
            </section>

            <section className="ev-block" aria-labelledby="ev-time-h">
              <h2 id="ev-time-h" className="ev-label mono"><span>[02]</span> Timeline</h2>
              <EventTimeline phases={phases} />
            </section>

            <section className="ev-block" aria-labelledby="ev-tracks-h">
              <h2 id="ev-tracks-h" className="ev-label mono"><span>[03]</span> {tracks.length === 1 ? 'Track' : 'Tracks'}</h2>
              <ol className="ev-tracks">
                {(tracks.length ? tracks : [{ id: 'tba', name: 'Tracks announcing soon' }]).map((t, i) => (
                  <Reveal as="li" key={t.id} delay={i * 0.06}>
                    <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                    <div><h3>{t.name}</h3>{t.description && <p>{t.description}</p>}</div>
                    {t.prize && <strong>{t.prize}</strong>}
                  </Reveal>
                ))}
              </ol>
            </section>

            <section className="ev-block" aria-labelledby="ev-facts-h">
              <h2 id="ev-facts-h" className="ev-label mono"><span>[04]</span> Good to know</h2>
              <dl className="ev-facts">
                {facts.map(([k, v]) => <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <div className="ev-links">
                {!rules.length && <Link href="/tracks#rules" className="link-arrow mono">Rules <span aria-hidden="true">&rarr;</span></Link>}
                <Link href="/code-of-conduct" className="link-arrow mono">Code of conduct <span aria-hidden="true">&rarr;</span></Link>
              </div>
            </section>

            {criteria.length > 0 && (
              <section className="ev-block" aria-labelledby="ev-judge-h">
                <h2 id="ev-judge-h" className="ev-label mono"><span>{num()}</span> How projects are judged</h2>
                <ol className="ev-criteria">
                  {criteria.map((c) => {
                    const total = criteria.reduce((s, x) => s + Number(x.weight || 0), 0) || 1;
                    return (
                      <li key={c.name}>
                        <span className="mono">{Math.round((Number(c.weight) / total) * 100)}%</span>
                        <div><h3>{c.name}</h3>{c.description && <p>{c.description}</p>}</div>
                        <i aria-hidden="true" style={{ width: `${(Number(c.weight) / total) * 100}%` }}></i>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {rules.length > 0 && (
              <section className="ev-block" aria-labelledby="ev-rules-h">
                <h2 id="ev-rules-h" className="ev-label mono"><span>{num()}</span> Rules</h2>
                <ol className="ev-rules">
                  {rules.map((r, i) => <li key={i}><span className="mono">{String(i + 1).padStart(2, '0')}</span><p>{r}</p></li>)}
                </ol>
                {event.submission_note && <p className="ev-subnote"><span className="mono">Submitting</span>{event.submission_note}</p>}
              </section>
            )}

            {faqs.length > 0 && (
              <section className="ev-block" aria-labelledby="ev-faq-h">
                <h2 id="ev-faq-h" className="ev-label mono"><span>{num()}</span> FAQ</h2>
                <div className="ev-faq">
                  {faqs.map((f, i) => (
                    <details key={i}>
                      <summary>{f.q}<span aria-hidden="true">+</span></summary>
                      <p>{f.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}

            {showcase.projects.length > 0 && (
              <section className="ev-block" aria-labelledby="ev-proj-h">
                <h2 id="ev-proj-h" className="ev-label mono"><span>{num()}</span> Projects · {showcase.projects.length}</h2>
                <ul className="ev-projects">
                  {showcase.projects.map((p) => (
                    <li key={p.id}>
                      <div><h3>{p.name}</h3>{p.tagline && <p>{p.tagline}</p>}<span className="mono ev-team">{p.team}{p.track ? ` · ${p.track}` : ''}</span></div>
                      <ProjectLinks p={p} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="ev-side" aria-label="Join this hackathon">
            <EntryPanel discord={discord} event={{ id: event.id, discordRequired: Boolean(event.discord_required), slug: event.slug, name: event.name, format: event.format, opensAt: event.registration_opens_at, closesAt: event.registration_closes_at, opensLabel: event.registration_opens_at ? fmt(event.registration_opens_at, tz, { day: 'numeric', month: 'short' }) : null }} />
          </aside>
        </div>
      </div>
    </main>
  );
}
