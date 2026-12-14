// Server-only: Discord OAuth and bot calls. Never import this from a client component.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const API = 'https://discord.com/api/v10';

export const DISCORD_INVITE = 'https://discord.gg/wWRm7uYgNV';
export const DISCORD_EVENT = 'beta-edition'; // the Builder role belongs to this hackathon
export const STATE_COOKIE = 'zh_discord_state';
export const STATE_SECONDS = 600;

export function discordConfig() {
  const e = process.env;
  const config = {
    clientId: e.DISCORD_CLIENT_ID,
    clientSecret: e.DISCORD_CLIENT_SECRET,
    botToken: e.DISCORD_BOT_TOKEN,
    guildId: e.DISCORD_GUILD_ID,
    roleId: e.DISCORD_BUILDER_ROLE_ID,
    redirectUri: e.DISCORD_REDIRECT_URI,
    serviceKey: e.SUPABASE_SERVICE_ROLE_KEY,
  };
  return Object.values(config).every(Boolean) ? config : null;
}

// The state sent to Discord is a signed payload. It only counts together with the random
// nonce kept in an httpOnly cookie, so a link made in another browser is refused.
const sign = (body, nonce, secret) => createHmac('sha256', secret).update(`${body}.${nonce}`).digest('base64url');

export function makeState(registrationId, secret) {
  const nonce = randomBytes(32).toString('base64url');
  const body = Buffer.from(JSON.stringify({ r: registrationId, exp: Date.now() + STATE_SECONDS * 1000 })).toString('base64url');
  return { nonce, state: `${body}.${sign(body, nonce, secret)}` };
}

export function readState(state, nonce, secret) {
  const [body, signature] = (state || '').split('.');
  if (!body || !signature || !nonce) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(body, nonce, secret));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const { r, exp } = JSON.parse(Buffer.from(body, 'base64url').toString());
  return exp > Date.now() ? r : null;
}

export function authorizeUrl(config, state) {
  const query = new URLSearchParams({
    client_id: config.clientId,
    response_type: 'code',
    redirect_uri: config.redirectUri,
    scope: 'identify guilds.join',
    state,
  });
  return `https://discord.com/oauth2/authorize?${query}`;
}

function request(path, { headers, ...options } = {}) {
  return fetch(`${API}${path}`, {
    ...options,
    headers: { 'User-Agent': 'DiscordBot (https://www.zura.com.ng, 1.0)', ...headers },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
}

// Returns the access token, or null if Discord refused the code or a scope is missing.
export async function exchangeCode(config, code) {
  const res = await request('/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
    }),
  });
  if (!res.ok) {
    console.error('discord token exchange failed', res.status);
    return null;
  }
  const { access_token: token, scope = '' } = await res.json();
  const granted = scope.split(' ');
  return granted.includes('identify') && granted.includes('guilds.join') ? token : null;
}

export async function fetchDiscordUser(token) {
  const res = await request('/users/@me', { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    console.error('discord user lookup failed', res.status);
    return null;
  }
  return res.json();
}

// Adds the person with the Builder role, or gives the role to an existing member.
// Returns 'connected' or the reason it failed (a key of RESULTS in the /discord page).
export async function addBuilder(config, userId, token) {
  const member = `/guilds/${config.guildId}/members/${userId}`;
  const headers = { Authorization: `Bot ${config.botToken}` };
  let res = await request(member, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ access_token: token, roles: [config.roleId] }),
  });
  if (res.status === 201) return 'connected';
  if (res.status === 204) {
    res = await request(`${member}/roles/${config.roleId}`, { method: 'PUT', headers });
    if (res.ok) return 'connected';
  }
  const { code } = await res.json().catch(() => ({}));
  console.error('discord add member failed', res.status, code);
  if (code === 30001) return 'server_limit';
  if (code === 40007) return 'banned';
  if (res.status === 429) return 'busy';
  if (res.status === 401 || res.status === 403) return 'permission';
  return 'failed';
}
