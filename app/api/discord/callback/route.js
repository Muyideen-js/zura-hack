import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { STATE_COOKIE, addBuilder, discordConfig, exchangeCode, fetchDiscordUser, readState } from '../../../../lib/discord.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function connect(req, config) {
  const query = req.nextUrl.searchParams;
  const registrationId = readState(query.get('state'), req.cookies.get(STATE_COOKIE)?.value, config.clientSecret);
  if (!registrationId) return 'expired';
  if (query.get('error')) return query.get('error') === 'access_denied' ? 'cancelled' : 'failed';
  if (!query.get('code')) return 'failed';

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, config.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: registration, error } = await db
    .from('registrations').select('id,hackathon_id').eq('id', registrationId).neq('status', 'cancelled').maybeSingle();
  if (error) throw new Error(`registration lookup: ${error.message}`);
  if (!registration) return 'failed';

  const token = await exchangeCode(config, query.get('code'));
  if (!token) return 'token';
  const person = await fetchDiscordUser(token);
  if (!person) return 'token';

  // One Discord account per registration, and one registration per Discord account.
  const { data: links, error: linkError } = await db
    .from('registration_discord')
    .select('registration_id,discord_id')
    .eq('hackathon_id', registration.hackathon_id)
    .or(`registration_id.eq.${registration.id},discord_id.eq.${person.id}`);
  if (linkError) throw new Error(`link lookup: ${linkError.message}`);
  if (links.some((l) => l.registration_id !== registration.id)) return 'taken';
  if (links.some((l) => l.discord_id !== person.id)) return 'different';

  const result = await addBuilder(config, person.id, token);
  if (result !== 'connected') return result;

  const { error: saveError } = await db.from('registration_discord').upsert({
    registration_id: registration.id,
    hackathon_id: registration.hackathon_id,
    discord_id: person.id,
    discord_username: person.username,
  });
  if (saveError) throw new Error(`save link: ${saveError.message}`);
  return 'connected';
}

// Discord sends people back here. Always ends on the /discord result page.
export async function GET(req) {
  const config = discordConfig();
  let status = 'failed';
  if (config) {
    try {
      status = await connect(req, config);
    } catch (e) {
      console.error('discord callback failed', e.message);
    }
  }
  const origin = config ? new URL(config.redirectUri).origin : req.nextUrl.origin;
  const res = NextResponse.redirect(`${origin}/discord?status=${status}`, 303);
  res.cookies.set(STATE_COOKIE, '', { path: '/api/discord', maxAge: 0 });
  return res;
}
