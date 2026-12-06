'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { FORMATS, TIMEZONES, call, fromInput, slugify, toInput, when } from './lib.js';

const DATE_KEYS = ['registration_opens_at', 'registration_closes_at', 'starts_at', 'submission_closes_at', 'ends_at'];
const DATE_LABELS = {
  registration_opens_at: 'Registration opens',
  registration_closes_at: 'Registration closes',
  starts_at: 'Kickoff (building starts)',
  submission_closes_at: 'Submissions close',
  ends_at: 'Event ends',
};

const FIELDS = [
  ['tagline', 'One-liner', 'A sentence on what it does.'],
  ['description', 'Write-up', 'The problem, the solution and how they built it.'],
  ['repo', 'Code repository', 'GitHub, GitLab or similar link.'],
  ['x_post', 'Demo post on X', 'Teams post their demo video on X with your hashtag, tag your account and paste the post link. Checked when they submit.'],
  ['video', 'Video link', 'A video link somewhere else (YouTube, Loom…).'],
  ['demo', 'Live link', 'Where judges can try the product.'],
];

const DEFAULT_CRITERIA = [
  { name: 'Impact', description: 'Does it matter? It solves a real problem for real people.', weight: 1 },
  { name: 'Execution', description: 'Does it work? A working demo beats a perfect deck.', weight: 1 },
  { name: 'Design', description: 'Is it easy and pleasant to use?', weight: 1 },
  { name: 'Pitch', description: "Can they explain the problem, the solution and what's next?", weight: 1 },
];

const DEFAULT_RULES = [
  'Teams build their project during the event. Ideas, sketches and research beforehand are fine.',
  'Open-source libraries, APIs and AI tools are allowed. Credit what you use.',
  'Submit before the deadline. Late submissions are not judged.',
  'Each person can be on one team only.',
  'Follow the code of conduct. Be kind and respectful to everyone.',
].join('\n');

const SECTIONS = [
  ['basics', 'Basics'], ['place', 'Format & place'], ['schedule', 'Schedule'], ['teams', 'Teams'],
  ['tracks', 'Tracks & prizes'], ['submission', 'Submission'], ['judging', 'Judging'], ['rules', 'Rules & FAQ'],
];

function blank() {
  return {
    id: '', name: '', slug: '', summary: '', description: '', prize_pool: '', status: 'draft',
    format: 'online', venue_name: '', venue_address: '', timezone: 'Africa/Lagos',
    registration_opens_at: '', registration_closes_at: '', starts_at: '', submission_closes_at: '', ends_at: '',
    min_team_size: 1, max_team_size: 4,
    submission_fields: { tagline: 'required', description: 'required', repo: 'required', video: 'off', demo: 'optional', x_post: 'required' },
    video_max_minutes: '2', submission_note: '', x_hashtag: 'zurahack', x_handle: 'zura_hack', community_url: '',
    tracks: [{ name: 'Open Build', description: 'Build anything that solves a real problem.', prize: '' }],
    criteria: DEFAULT_CRITERIA, rules: DEFAULT_RULES, faqs: [],
  };
}

function fromEvent(h) {
  const tz = h.timezone || 'Africa/Lagos';
  return {
    ...blank(),
    ...Object.fromEntries(['id', 'name', 'slug', 'summary', 'description', 'prize_pool', 'status', 'format', 'venue_name', 'venue_address', 'submission_note', 'rules'].map((k) => [k, h[k] ?? ''])),
    timezone: tz,
    ...Object.fromEntries(DATE_KEYS.map((k) => [k, toInput(h[k], tz)])),
    min_team_size: h.min_team_size ?? 1,
    max_team_size: h.max_team_size ?? 4,
    // Events saved before the X field existed don't have it switched on.
    submission_fields: { ...blank().submission_fields, x_post: 'off', ...(h.submission_fields || {}) },
    x_hashtag: h.x_hashtag || 'zurahack',
    x_handle: h.x_handle || 'zura_hack',
    community_url: h.community_url || '',
    video_max_minutes: h.video_max_minutes == null ? '' : String(h.video_max_minutes),
    tracks: (h.tracks || []).map((t) => ({ id: t.id, name: t.name, description: t.description || '', prize: t.prize || '' })),
    criteria: (h.criteria || []).map((c) => ({ id: c.id, name: c.name, description: c.description || '', weight: Number(c.weight) })),
    faqs: h.faqs || [],
  };
}

/* ------------------------------ inputs ----------------------------- */

function Field({ id, label, hint, children, wide }) {
  return (
    <div className={`cs-field${wide ? ' wide' : ''}`}>
      <label htmlFor={id}>{label}{hint && <span>{hint}</span>}</label>
      {children}
    </div>
  );
}

function Segmented({ value, options, onChange, label }) {
  return (
    <div className="cs-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

function Stepper({ id, value, min, max, onChange }) {
  return (
    <div className="cs-stepper">
      <button type="button" aria-label="Decrease" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <input id={id} inputMode="numeric" value={value} onChange={(e) => { const n = parseInt(e.target.value, 10); if (n >= min && n <= max) onChange(n); }} />
      <button type="button" aria-label="Increase" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

function Section({ id, n, title, intro, children }) {
  return (
    <section id={`b-${id}`} className="cs-section" aria-labelledby={`b-${id}-h`}>
      <header>
        <span className="mono">{String(n).padStart(2, '0')}</span>
        <div><h2 id={`b-${id}-h`}>{title}</h2>{intro && <p>{intro}</p>}</div>
      </header>
      <div className="cs-section-body">{children}</div>
    </section>
  );
}

function RowTools({ i, count, onMove, onRemove, label }) {
  return (
    <div className="cs-rowtools">
      <button type="button" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => onMove(i, -1)}>↑</button>
      <button type="button" aria-label={`Move ${label} down`} disabled={i === count - 1} onClick={() => onMove(i, 1)}>↓</button>
      <button type="button" aria-label={`Remove ${label}`} className="x" onClick={() => onRemove(i)}>×</button>
    </div>
  );
}

/* ------------------------------ builder ---------------------------- */

export default function Builder({ event, onSaved, onDirty }) {
  const [form, setForm] = useState(() => (event ? fromEvent(event) : blank()));
  const [base, setBase] = useState(() => JSON.stringify(event ? fromEvent(event) : blank()));
  const [slugTouched, setSlugTouched] = useState(!!event);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [active, setActive] = useState('basics');
  const scroller = useRef(null);

  useEffect(() => {
    const f = event ? fromEvent(event) : blank();
    setForm(f); setBase(JSON.stringify(f)); setSlugTouched(!!event); setError(''); setMsg('');
  }, [event]);

  const dirty = JSON.stringify(form) !== base;
  useEffect(() => { onDirty?.(dirty); }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Highlight the section in view.
  useEffect(() => {
    const els = SECTIONS.map(([id]) => document.getElementById(`b-${id}`)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (seen[0]) setActive(seen[0].target.id.slice(2));
    }, { rootMargin: '-15% 0px -70% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const set = (k) => (v) => { setMsg(''); setForm((f) => ({ ...f, [k]: v && v.target ? v.target.value : v })); };
  const setName = (e) => {
    const name = e.target.value;
    setMsg('');
    setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : slugify(name) }));
  };
  const list = (key) => ({
    update: (i, k) => (e) => setForm((f) => ({ ...f, [key]: f[key].map((row, j) => (j === i ? { ...row, [k]: e && e.target ? e.target.value : e } : row)) })),
    add: (row) => setForm((f) => ({ ...f, [key]: [...f[key], row] })),
    remove: (i) => setForm((f) => ({ ...f, [key]: f[key].filter((_, j) => j !== i) })),
    move: (i, d) => setForm((f) => {
      const a = [...f[key]]; const j = i + d;
      if (j < 0 || j >= a.length) return f;
      [a[i], a[j]] = [a[j], a[i]];
      return { ...f, [key]: a };
    }),
  });
  const tracks = list('tracks');
  const criteria = list('criteria');
  const faqs = list('faqs');

  const tz = form.timezone;
  const iso = useMemo(() => Object.fromEntries(DATE_KEYS.map((k) => [k, fromInput(form[k], tz)])), [form, tz]);

  const dateIssue = useMemo(() => {
    const t = (k) => (iso[k] ? new Date(iso[k]).getTime() : null);
    if (t('registration_opens_at') && t('registration_closes_at') && t('registration_opens_at') > t('registration_closes_at')) return 'Registration must open before it closes.';
    if (t('registration_opens_at') && t('starts_at') && t('registration_opens_at') > t('starts_at')) return 'Registration must open before kickoff.';
    if (t('starts_at') && t('ends_at') && t('starts_at') >= t('ends_at')) return 'Kickoff must be before the event ends.';
    if (t('submission_closes_at') && t('starts_at') && t('submission_closes_at') <= t('starts_at')) return 'Submissions must close after kickoff.';
    if (t('submission_closes_at') && t('ends_at') && t('submission_closes_at') > t('ends_at')) return 'Submissions must close by the time the event ends.';
    return '';
  }, [iso]);

  const checks = [
    { label: 'Name and URL', ok: form.name.trim().length >= 3 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug), need: true, at: 'basics' },
    { label: 'Summary', ok: form.summary.trim().length > 0, at: 'basics' },
    { label: 'Venue', ok: form.format === 'online' || form.venue_name.trim().length > 0, need: true, at: 'place' },
    { label: 'All dates, in order', ok: DATE_KEYS.every((k) => form[k]) && !dateIssue, need: true, at: 'schedule' },
    { label: 'At least one track', ok: form.tracks.some((t) => t.name.trim()), need: true, at: 'tracks' },
    { label: 'Judging criteria', ok: form.criteria.some((c) => c.name.trim()), need: true, at: 'judging' },
    { label: 'Rules', ok: form.rules.trim().length > 0, at: 'rules' },
  ];
  const ready = checks.every((c) => !c.need || c.ok);
  const isDraft = form.status === 'draft';
  const scored = !!event?.scored;
  const hasVideo = form.submission_fields.video !== 'off' || form.submission_fields.x_post !== 'off';
  const totalWeight = form.criteria.reduce((s, c) => s + (Number(c.weight) || 0), 0);

  async function save(publish) {
    setBusy(publish ? 'publish' : 'save'); setError(''); setMsg('');
    const payload = {
      ...form,
      ...iso,
      status: publish && isDraft ? 'published' : form.status,
      video_max_minutes: hasVideo ? form.video_max_minutes : '',
      tracks: form.tracks,
      criteria: scored ? undefined : form.criteria.map((c) => ({ ...c, weight: Number(c.weight) })),
    };
    if (scored) delete payload.criteria;
    try {
      const id = await call('admin_save_hackathon', { p: payload });
      await onSaved(id);
      setMsg(publish && isDraft ? 'Published. The event page is live.' : 'All changes saved.');
    } catch (e) { setError(e.message); }
    setBusy('');
  }

  const jump = (id) => document.getElementById(`b-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="cs-builder" ref={scroller}>
      <nav className="cs-toc" aria-label="Builder sections">
        <ol>
          {SECTIONS.map(([id, label], i) => (
            <li key={id}><button type="button" className={active === id ? 'on' : ''} onClick={() => jump(id)}><span className="mono">{String(i + 1).padStart(2, '0')}</span>{label}</button></li>
          ))}
        </ol>
      </nav>

      <form className="cs-form" onSubmit={(e) => { e.preventDefault(); save(false); }} noValidate>
        <Section id="basics" n={1} title="Basics" intro="What people see first on the hackathons list and the event page.">
          <div className="cs-grid">
            <Field id="b-name" label="Hackathon name" wide><input id="b-name" className="cs-input" placeholder="Zura Hack: Lagos Edition" value={form.name} onChange={setName} /></Field>
            <Field id="b-slug" label="Page URL" hint="lowercase, numbers, dashes" wide>
              <div className="cs-affix"><span className="mono">zura.com.ng/hackathon/</span><input id="b-slug" className="cs-input" value={form.slug} onChange={(e) => { setSlugTouched(true); set('slug')(slugify(e.target.value) + (e.target.value.endsWith('-') ? '-' : '')); }} /></div>
            </Field>
            <Field id="b-summary" label="One-line summary" hint={`${form.summary.length}/160`} wide><input id="b-summary" className="cs-input" maxLength={160} placeholder="Two weeks to build something people use." value={form.summary} onChange={set('summary')} /></Field>
            <Field id="b-desc" label="About this hackathon" hint="optional" wide><textarea id="b-desc" className="cs-input" rows={4} placeholder="Who it's for, what you'll build, what makes this edition special." value={form.description} onChange={set('description')} /></Field>
            <Field id="b-community" label="Community link" hint="WhatsApp, Discord… only registered people see it" wide><input id="b-community" className="cs-input" type="url" placeholder="https://chat.whatsapp.com/…" value={form.community_url} onChange={set('community_url')} /></Field>
            <Field id="b-prize" label="Prize pool" hint="shown on the event page"><input id="b-prize" className="cs-input" placeholder="₦1,000,000 in prizes" value={form.prize_pool} onChange={set('prize_pool')} /></Field>
          </div>
        </Section>

        <Section id="place" n={2} title="Format & place">
          <Segmented label="Format" value={form.format} options={FORMATS} onChange={set('format')} />
          {form.format !== 'online' && (
            <div className="cs-grid">
              <Field id="b-venue" label="Venue name"><input id="b-venue" className="cs-input" placeholder="Zone Tech Park" value={form.venue_name} onChange={set('venue_name')} /></Field>
              <Field id="b-addr" label="Address"><input id="b-addr" className="cs-input" placeholder="Gbagada, Lagos" value={form.venue_address} onChange={set('venue_address')} /></Field>
            </div>
          )}
          <div className="cs-grid">
            <Field id="b-tz" label="Event timezone" hint="all times below use it">
              <select id="b-tz" className="cs-input" value={form.timezone} onChange={set('timezone')}>
                {TIMEZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
          </div>
        </Section>

        <Section id="schedule" n={3} title="Schedule" intro="Registration, team changes and submissions open and close on these times automatically.">
          <div className="cs-grid">
            {DATE_KEYS.map((k) => (
              <Field key={k} id={`b-${k}`} label={DATE_LABELS[k]}>
                <input id={`b-${k}`} className="cs-input" type="datetime-local" value={form[k]} onChange={set(k)} />
              </Field>
            ))}
          </div>
          {dateIssue && <p className="cs-warn" role="alert">{dateIssue}</p>}
          {DATE_KEYS.some((k) => form[k]) && (
            <ol className="cs-timeline">
              {DATE_KEYS.filter((k) => iso[k]).sort((a, b) => new Date(iso[a]) - new Date(iso[b])).map((k) => (
                <li key={k}><span className="mono">{when(iso[k], tz)}</span>{DATE_LABELS[k]}</li>
              ))}
            </ol>
          )}
        </Section>

        <Section id="teams" n={4} title="Teams" intro="Builders form teams in their workspace. Set 1 as the minimum to allow solo builders.">
          <div className="cs-grid">
            <Field id="b-min" label="Minimum team size"><Stepper id="b-min" value={form.min_team_size} min={1} max={form.max_team_size} onChange={set('min_team_size')} /></Field>
            <Field id="b-max" label="Maximum team size"><Stepper id="b-max" value={form.max_team_size} min={form.min_team_size} max={10} onChange={set('max_team_size')} /></Field>
          </div>
          <p className="cs-note">{form.min_team_size === 1 ? `Solo builders welcome. Teams of up to ${form.max_team_size}.` : `Teams need ${form.min_team_size}${form.max_team_size > form.min_team_size ? ` to ${form.max_team_size}` : ''} members to submit.`}</p>
        </Section>

        <Section id="tracks" n={5} title="Tracks & prizes" intro="Teams pick one track when they submit. With one track, it's picked for them.">
          <ol className="cs-rows">
            {form.tracks.map((t, i) => (
              <li key={t.id || `new-${i}`} className="cs-row">
                <span className="mono cs-idx">{String(i + 1).padStart(2, '0')}</span>
                <div className="cs-row-fields">
                  <input className="cs-input" aria-label="Track name" placeholder="Track name" value={t.name} onChange={tracks.update(i, 'name')} />
                  <input className="cs-input" aria-label="Prize" placeholder="Prize (optional)" value={t.prize} onChange={tracks.update(i, 'prize')} />
                  <input className="cs-input wide" aria-label="Track description" placeholder="What should teams build?" value={t.description} onChange={tracks.update(i, 'description')} />
                </div>
                <RowTools i={i} count={form.tracks.length} onMove={tracks.move} onRemove={tracks.remove} label="track" />
              </li>
            ))}
          </ol>
          <button type="button" className="cs-add" onClick={() => tracks.add({ name: '', description: '', prize: '' })}>+ Add track</button>
        </Section>

        <Section id="submission" n={6} title="Submission" intro="Choose what teams hand in. The workspace form and reminder emails follow these settings.">
          <ul className="cs-fields">
            <li><div><strong>Project name</strong><span>Always required.</span></div><span className="mono cs-fixed">Required</span></li>
            {FIELDS.map(([k, l, d]) => (
              <li key={k}>
                <div><strong>{l}</strong><span>{d}</span></div>
                <Segmented label={l} value={form.submission_fields[k]} options={[['required', 'Required'], ['optional', 'Optional'], ['off', 'Off']]}
                  onChange={(v) => setForm((f) => ({ ...f, submission_fields: { ...f.submission_fields, [k]: v } }))} />
              </li>
            ))}
          </ul>
          <div className="cs-grid">
            {form.submission_fields.x_post !== 'off' && (
              <>
                <Field id="b-tag" label="X hashtag" hint="the post must include it">
                  <div className="cs-affix"><span className="mono">#</span><input id="b-tag" className="cs-input" value={form.x_hashtag} onChange={(e) => set('x_hashtag')(e.target.value.replace(/[^A-Za-z0-9_]/g, '').toLowerCase().slice(0, 40))} /></div>
                </Field>
                <Field id="b-handle" label="X account to tag" hint="the post must tag it">
                  <div className="cs-affix"><span className="mono">@</span><input id="b-handle" className="cs-input" value={form.x_handle} onChange={(e) => set('x_handle')(e.target.value.replace(/[^A-Za-z0-9_]/g, '').slice(0, 15))} /></div>
                </Field>
              </>
            )}
            {hasVideo && (
              <Field id="b-video" label="Video length limit" hint="minutes, blank for none">
                <input id="b-video" className="cs-input" inputMode="numeric" placeholder="No limit" value={form.video_max_minutes} onChange={(e) => set('video_max_minutes')(e.target.value.replace(/\D/g, '').slice(0, 2))} />
              </Field>
            )}
            <Field id="b-note" label="Instructions for teams" hint="optional, shown above the form" wide>
              <textarea id="b-note" className="cs-input" rows={3} placeholder="E.g. Make your repo public so judges can open it." value={form.submission_note} onChange={set('submission_note')} />
            </Field>
          </div>
        </Section>

        <Section id="judging" n={7} title="Judging" intro="Judges score each criterion from 0 to 10. Weights decide how much each counts toward the final score.">
          {scored && <p className="cs-warn">Judges have started scoring, so criteria are locked.</p>}
          <ol className="cs-rows">
            {form.criteria.map((c, i) => (
              <li key={c.id || `new-${i}`} className="cs-row">
                <span className="mono cs-idx">{String(i + 1).padStart(2, '0')}</span>
                <div className="cs-row-fields crit">
                  <input className="cs-input" aria-label="Criterion" placeholder="Criterion" disabled={scored} value={c.name} onChange={criteria.update(i, 'name')} />
                  <div className="cs-weight">
                    <label className="mono" htmlFor={`w-${i}`}>Weight</label>
                    <input id={`w-${i}`} className="cs-input" inputMode="decimal" disabled={scored} value={c.weight} onChange={(e) => criteria.update(i, 'weight')(e.target.value.replace(/[^\d.]/g, ''))} />
                    <span className="mono">{totalWeight ? Math.round(((Number(c.weight) || 0) / totalWeight) * 100) : 0}%</span>
                  </div>
                  <input className="cs-input wide" aria-label="What judges look for" placeholder="What judges look for" disabled={scored} value={c.description} onChange={criteria.update(i, 'description')} />
                </div>
                {!scored && <RowTools i={i} count={form.criteria.length} onMove={criteria.move} onRemove={criteria.remove} label="criterion" />}
              </li>
            ))}
          </ol>
          {!scored && form.criteria.length < 8 && <button type="button" className="cs-add" onClick={() => criteria.add({ name: '', description: '', weight: 1 })}>+ Add criterion</button>}
        </Section>

        <Section id="rules" n={8} title="Rules & FAQ" intro="Shown on the event page. Write one rule per line.">
          <Field id="b-rules" label="Rules" hint={`${form.rules.split('\n').filter((l) => l.trim()).length} rules`} wide>
            <textarea id="b-rules" className="cs-input" rows={7} value={form.rules} onChange={set('rules')} />
          </Field>
          <h3 className="cs-sub mono">Frequently asked questions</h3>
          <ol className="cs-rows">
            {form.faqs.map((f, i) => (
              <li key={i} className="cs-row">
                <span className="mono cs-idx">Q{i + 1}</span>
                <div className="cs-row-fields faq">
                  <input className="cs-input" aria-label="Question" placeholder="Question" value={f.q} onChange={faqs.update(i, 'q')} />
                  <textarea className="cs-input" aria-label="Answer" rows={2} placeholder="Answer" value={f.a} onChange={faqs.update(i, 'a')} />
                </div>
                <RowTools i={i} count={form.faqs.length} onMove={faqs.move} onRemove={faqs.remove} label="question" />
              </li>
            ))}
          </ol>
          <button type="button" className="cs-add" onClick={() => faqs.add({ q: '', a: '' })}>+ Add question</button>
        </Section>
      </form>

      <aside className="cs-rail" aria-label="Publish">
        <div className="cs-card">
          <p className="mono cs-card-k">{isDraft ? 'Draft' : 'Live settings'}</p>
          <h3>{isDraft ? 'Ready to publish?' : 'Editing a live event'}</h3>
          <ul className="cs-checks">
            {checks.map((c) => (
              <li key={c.label} className={c.ok ? 'ok' : c.need ? 'need' : ''}>
                <button type="button" onClick={() => jump(c.at)}>
                  <i aria-hidden="true">{c.ok ? '✓' : c.need ? '!' : '·'}</i>{c.label}{!c.ok && !c.need && <em>recommended</em>}
                </button>
              </li>
            ))}
          </ul>
          {error && <p className="cs-error" role="alert">{error}</p>}
          {msg && !dirty && <p className="cs-ok" role="status">{msg}</p>}
          <div className="cs-actions">
            {isDraft && <button type="button" className="btn btn-signal" disabled={!!busy || !ready} onClick={() => save(true)}>{busy === 'publish' ? 'Publishing…' : 'Publish event'} <span aria-hidden="true">&rarr;</span></button>}
            <button type="button" className={`btn ${isDraft ? 'btn-line' : 'btn-signal'}`} disabled={!!busy || (!dirty && !!form.id)} onClick={() => save(false)}>
              {busy === 'save' ? 'Saving…' : form.id ? (isDraft ? 'Save draft' : 'Save changes') : 'Create draft'}
            </button>
          </div>
          {isDraft && !ready && <p className="cs-hint">Finish the items marked ! to publish.</p>}
          {!isDraft && <p className="cs-hint">Changes go live on the event page within a minute.</p>}
        </div>
      </aside>

      {dirty && (
        <div className="cs-savebar" role="status">
          <span><i aria-hidden="true"></i>Unsaved changes</span>
          <button type="button" className="btn btn-line btn-sm" onClick={() => setForm(JSON.parse(base))}>Discard</button>
          <button type="button" className="btn btn-signal btn-sm" disabled={!!busy} onClick={() => save(false)}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      )}
    </div>
  );
}
