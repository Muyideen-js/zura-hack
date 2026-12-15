'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase/browser.js';
import { DISCORD_INVITE } from '../../../lib/discord-public.js';

// Connects the participant's Discord account and gives them the Builder role.
// `required` = the hackathon only accepts submissions from teams who all connected.
export default function DiscordCard({ hackathonId, required = false, className = '' }) {
  const [link, setLink] = useState(undefined); // undefined = not checked yet
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const { data } = await supabase.from('registrations').select('registration_discord(discord_username)')
        .eq('hackathon_id', hackathonId).eq('user_id', session?.user?.id || '').maybeSingle();
      if (live) setLink(data?.registration_discord || null);
    })();
    // Coming back from Discord with the browser's Back button restores the page as it was left.
    const restored = (e) => { if (e.persisted) setBusy(false); };
    window.addEventListener('pageshow', restored);
    return () => { live = false; window.removeEventListener('pageshow', restored); };
  }, [hackathonId]);

  async function connect() {
    setBusy(true);
    setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/discord/start', { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token || ''}` } });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      window.location.assign(body.url);
    } catch (e) {
      setError(e instanceof TypeError || e instanceof SyntaxError ? 'We could not reach Discord. Please try again.' : e.message);
      setBusy(false);
    }
  }

  if (link === undefined) return null;
  return (
    <section className={`entry-card discord${required && !link ? ' entry-cta' : ''} ${className}`} aria-labelledby="discord-h">
      <span className="entry-k mono">{required && !link ? 'Required · Discord' : 'Discord'}</span>
      {link ? (
        <>
          <h2 id="discord-h">You&apos;re connected.</h2>
          <p>You joined as <b>{link.discord_username}</b> with the Builder role.</p>
          <a className="btn btn-line" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">Open Discord <span aria-hidden="true">&#8599;</span></a>
        </>
      ) : (
        <>
          <h2 id="discord-h">{required ? 'Connect Discord to submit.' : 'Get your Builder role.'}</h2>
          <p>{required ? 'Everyone on your team must connect before you can submit. You join the server with the Builder role.' : "Connect Discord and we'll add you to the server."}</p>
          <p className="rg-error" role="alert">{error}</p>
          <button type="button" className="btn btn-signal" onClick={connect} disabled={busy}>{busy ? 'Opening Discord…' : 'Connect Discord'} <span aria-hidden="true">&rarr;</span></button>
        </>
      )}
    </section>
  );
}
