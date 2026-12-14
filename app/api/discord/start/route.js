import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { DISCORD_EVENT, STATE_COOKIE, STATE_SECONDS, authorizeUrl, discordConfig, makeState } from '../../../../lib/discord.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const fail = (error, status) => NextResponse.json({ error }, { status });

// Called by the Connect Discord button with the person's Supabase session.
export async function POST(req) {
  const config = discordConfig();
  if (!config) return fail('Discord is not available right now.', 503);

  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!token) return fail('Please sign in again.', 401);

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return fail('Please sign in again.', 401);

  const { data: registration, error } = await supabase
    .from('registrations')
    .select('id, hackathons!inner(slug)')
    .eq('user_id', user.id)
    .eq('hackathons.slug', DISCORD_EVENT)
    .neq('status', 'cancelled')
    .maybeSingle();
  if (error) {
    console.error('discord start: registration lookup failed', error.message);
    return fail('Something went wrong. Please try again.', 500);
  }
  if (!registration) return fail('Register for the hackathon first.', 403);

  const { state, nonce } = makeState(registration.id, config.clientSecret);
  const res = NextResponse.json({ url: authorizeUrl(config, state) });
  res.cookies.set(STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: config.redirectUri.startsWith('https:'),
    sameSite: 'lax', // Discord sends people back with a top-level redirect
    path: '/api/discord',
    maxAge: STATE_SECONDS,
  });
  return res;
}
