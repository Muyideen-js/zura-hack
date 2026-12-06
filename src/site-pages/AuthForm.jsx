'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { supabase } from '../../lib/supabase/browser.js';

export default function AuthForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!email.trim()) return setError('Enter your email address.');
    setBusy(true);
    setError('');
    const { error: signInError } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    if (signInError) setError(signInError.message);
    else setSent(true);
    setBusy(false);
  }

  return (
    <main id="main" className="auth-page">
      <div className="shell auth-shell">
        <div className="auth-copy">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>Participant access</span></Reveal>
          <Words now as="h1" className="ph-title" text="Your builder *dashboard.*" />
          <Reveal now as="p" className="ph-lede" delay={0.2}>Sign in with a magic link to manage your hackathon registration, team and project.</Reveal>
        </div>
        <Reveal className="auth-card" delay={0.3}>
          {sent ? (
            <div className="auth-message"><span className="mono">Check your inbox</span><h2>Magic link sent.</h2><p>Open the link in your email to continue to your dashboard. You can close this tab after opening it.</p><button type="button" className="btn btn-line" onClick={() => setSent(false)}>Use another email</button></div>
          ) : (
            <form onSubmit={submit} noValidate>
              <label className="mono" htmlFor="auth-email">Email address</label>
              <input id="auth-email" className="input" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              <p className="auth-help">We&apos;ll send a one-time sign-in link. No password to remember.</p>
              {error && <p className="rg-error" role="alert">{error}</p>}
              <button className="btn btn-signal" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send magic link'} <span aria-hidden="true">&rarr;</span></button>
            </form>
          )}
        </Reveal>
      </div>
    </main>
  );
}
