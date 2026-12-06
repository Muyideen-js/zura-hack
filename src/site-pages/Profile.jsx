'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Reveal, Words } from '../components/site/Motion.jsx';
import HackerPass, { Choice } from '../components/site/HackerPass.jsx';
import { supabase } from '../../lib/supabase/browser.js';
import { safeNext, useParticipant } from '../hooks/useParticipant.js';

const CRAFTS = ['Developer', 'Designer', 'Founder', 'Student', 'Product manager', 'Other'];
const LEVELS = ['Beginner', 'Intermediate', 'Experienced'];
const USERNAME = /^[a-z0-9_]{3,20}$/;

const HANDLE_NOTE = {
  checking: 'Checking…',
  ok: 'Available',
  taken: 'Taken. Try another.',
  invalid: '3–20 characters: letters, numbers and _',
};

export default function Profile() {
  const router = useRouter();
  const { loading, user, profile, onboarded, refresh } = useParticipant();
  const [next, setNext] = useState(null);
  const [form, setForm] = useState({ name: '', username: '', phone: '', craft: '', level: 'Intermediate', skills: '' });
  const [handle, setHandle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('next');
    setNext(raw ? safeNext(raw) : null);
  }, []);

  // Returning from the email link with a finished profile: go straight on.
  useEffect(() => {
    if (!loading && onboarded && next) router.replace(next);
  }, [loading, onboarded, next, router]);

  useEffect(() => {
    if (!profile) return;
    setForm({
      name: profile.onboarded_at ? profile.display_name || '' : '',
      username: profile.username || '',
      phone: profile.phone || '',
      craft: profile.craft || '',
      level: profile.level || 'Intermediate',
      skills: (profile.skills || []).join(', '),
    });
  }, [profile]);

  // Live availability check, debounced. Your own current username counts as available.
  useEffect(() => {
    const u = form.username;
    if (!u) return setHandle('');
    if (!USERNAME.test(u)) return setHandle('invalid');
    if (u === profile?.username) return setHandle('ok');
    setHandle('checking');
    const timer = setTimeout(async () => {
      const { data } = await supabase.rpc('username_available', { p_username: u });
      setHandle(data ? 'ok' : 'taken');
    }, 350);
    return () => clearTimeout(timer);
  }, [form.username, profile?.username]);

  const set = (k) => (v) => { setSaved(false); setForm((f) => ({ ...f, [k]: v && v.target ? v.target.value : v })); };

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) return setError('Add your full name.');
    if (!USERNAME.test(form.username)) return setError('Pick a username: 3–20 letters, numbers or _.');
    if (handle === 'taken') return setError('That username is taken. Try another.');
    if (!form.craft) return setError('Pick what you do.');
    setBusy(true);
    setError('');
    const { error: saveError } = await supabase.from('profiles').update({
      display_name: form.name.trim(),
      username: form.username,
      phone: form.phone.trim() || null,
      craft: form.craft,
      level: form.level,
      skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      onboarded_at: profile?.onboarded_at || new Date().toISOString(),
    }).eq('id', user.id);
    setBusy(false);
    if (saveError?.code === '23505') { setHandle('taken'); return setError('That username is taken. Try another.'); }
    if (saveError?.message?.includes('reserved')) { setHandle('taken'); return setError(saveError.message); }
    if (saveError) return setError('We could not save your profile. Try again.');
    if (next) { router.replace(next); return; }
    setSaved(true);
    refresh();
  }

  if (loading || (onboarded && next)) return <main id="main" className="pf"><div className="shell"><p className="mono pf-wait">Loading…</p></div></main>;

  if (!user) {
    return (
      <main id="main" className="pf">
        <div className="shell pf-empty">
          <Words now as="h1" className="pf-title" text="Sign up *first.*" />
          <Reveal now delay={0.2}><Link className="btn btn-signal" href="/auth?next=/profile">Sign up <span aria-hidden="true">&rarr;</span></Link></Reveal>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="pf">
      <div className="shell pf-grid">
        <div>
          <Reveal now className="ph-meta mono"><span>{onboarded ? 'Your profile' : 'Step 2 of 2'}</span><span>/</span><span>{user.email}</span></Reveal>
          <Words now as="h1" className="pf-title" text={onboarded ? 'Edit your *profile.*' : 'Create your *profile.*'} />
          <Reveal now as="form" className="pf-form" delay={0.2} onSubmit={submit} noValidate>
            <div className="pf-row">
              <div className="field">
                <label htmlFor="pf-name">Full name</label>
                <input id="pf-name" className="input" autoComplete="name" placeholder="Amina Bello" value={form.name} onChange={set('name')} />
              </div>
              <div className="field">
                <label htmlFor="pf-phone">Phone or WhatsApp <span className="opt">optional</span></label>
                <input id="pf-phone" type="tel" className="input" autoComplete="tel" placeholder="080 0000 0000" value={form.phone} onChange={set('phone')} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="pf-username">Username <span className="opt">one per person, unique</span></label>
              <div className={`pf-handle ${handle}`}>
                <span className="mono" aria-hidden="true">@</span>
                <input
                  id="pf-username" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false}
                  maxLength={20} placeholder="amina_builds" value={form.username}
                  aria-describedby="pf-username-note"
                  onChange={(e) => set('username')(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                />
              </div>
              <span id="pf-username-note" className={`pf-note mono ${handle}`} aria-live="polite">{HANDLE_NOTE[handle] || 'Shown to teammates and judges.'}</span>
            </div>
            <p className="rg-q mono">I am a</p>
            <Choice name="craft" options={CRAFTS} value={form.craft} onChange={set('craft')} />
            <p className="rg-q mono">Experience</p>
            <Choice name="level" options={LEVELS} value={form.level} onChange={set('level')} />
            <div className="field">
              <label htmlFor="pf-skills">Skills <span className="opt">optional, comma separated</span></label>
              <input id="pf-skills" className="input" placeholder="React, Python, Figma" value={form.skills} onChange={set('skills')} />
            </div>
            <p className="rg-error" role="alert">{error}</p>
            <div className="row-gap">
              <button className="btn btn-signal" type="submit" disabled={busy}>{busy ? 'Saving…' : next ? 'Save and continue' : 'Save profile'} <span aria-hidden="true">&rarr;</span></button>
              {saved && <span className="mono pf-saved" role="status">Saved</span>}
            </div>
          </Reveal>
        </div>
        <Reveal now className="pf-pass" delay={0.3}>
          <HackerPass data={{ name: form.name, handle: form.username, email: user.email, role: form.craft, level: form.level, skills: form.skills, team: '—', format: 'Builder' }} />
        </Reveal>
      </div>
    </main>
  );
}
