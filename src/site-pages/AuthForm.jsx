'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Reveal, Words } from '../components/site/Motion.jsx';
import { supabase } from '../../lib/supabase/browser.js';
import { safeNext, useParticipant } from '../hooks/useParticipant.js';

const COPY = {
  signup: {
    crumb: 'Sign up', title: 'Join *Zura Hack.*', lede: 'One account for every hackathon. No password needed.',
    help: "We'll email you a link to confirm your address and create your account.", button: 'Create account',
    switchText: 'Already have an account?', switchLabel: 'Sign in', switchHref: '/signin',
  },
  signin: {
    crumb: 'Sign in', title: 'Welcome *back.*', lede: "Enter your email and we'll send you a sign-in link. No password needed.",
    help: 'Use the email you signed up with.', button: 'Send sign-in link',
    switchText: 'New to Zura Hack?', switchLabel: 'Create an account', switchHref: '/auth',
  },
};

export default function AuthForm({ mode = 'signup' }) {
  const c = COPY[mode] || COPY.signup;
  const router = useRouter();
  const { loading, user, onboarded } = useParticipant();
  const [next, setNext] = useState('/dashboard');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setNext(safeNext(new URLSearchParams(window.location.search).get('next')));
  }, []);

  // Already signed in: continue to profile setup or the requested page.
  useEffect(() => {
    if (loading || !user) return;
    router.replace(onboarded ? next : `/profile?next=${encodeURIComponent(next)}`);
  }, [loading, user, onboarded, next, router]);

  async function submit(e) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.');
    setBusy(true);
    setError('');
    const { error: signInError } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${window.location.origin}/profile?next=${encodeURIComponent(next)}`,
        // Sign-in never creates an account, so a typo can't make a second one.
        shouldCreateUser: mode !== 'signin',
      },
    });
    if (!signInError) setSent(true);
    else if (mode === 'signin' && /signup|not allowed|not found/i.test(signInError.message)) setError('no-account');
    else if (/rate|seconds/i.test(signInError.message)) setError('Too many attempts. Wait a minute and try again.');
    else setError(signInError.message);
    setBusy(false);
  }

  return (
    <main id="main" className="auth-page">
      <div className="shell auth-shell">
        <div className="auth-copy">
          <Reveal now className="ph-meta mono"><Link href="/">Home</Link><span>/</span><span>{c.crumb}</span></Reveal>
          <Words now as="h1" className="ph-title" text={c.title} />
          <Reveal now as="p" className="ph-lede" delay={0.2}>{c.lede}</Reveal>
        </div>
        <Reveal now className="auth-card" delay={0.3}>
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div key="sent" className="auth-message" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}>
                <span className="mono">Check your inbox</span>
                <h2>Link sent.</h2>
                <p>Open the email we sent to <strong>{email.trim().toLowerCase()}</strong> to continue.</p>
                <button type="button" className="btn btn-line" onClick={() => setSent(false)}>Use another email</button>
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={submit} noValidate initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}>
                <label className="mono" htmlFor="auth-email">Email</label>
                <input id="auth-email" className="input" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                <p className="auth-help">{c.help}</p>
                {error === 'no-account' ? (
                  <p className="rg-error" role="alert">No account uses this email. <Link href={`/auth?next=${encodeURIComponent(next)}`}>Create one instead</Link>.</p>
                ) : error && <p className="rg-error" role="alert">{error}</p>}
                <button className="btn btn-signal" type="submit" disabled={busy}>{busy ? 'Sending…' : c.button} <span aria-hidden="true">&rarr;</span></button>
                <p className="auth-switch">{c.switchText} <Link href={next === '/dashboard' ? c.switchHref : `${c.switchHref}?next=${encodeURIComponent(next)}`}>{c.switchLabel}</Link></p>
              </motion.form>
            )}
          </AnimatePresence>
        </Reveal>
      </div>
    </main>
  );
}
