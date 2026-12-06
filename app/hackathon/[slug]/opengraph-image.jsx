import { ImageResponse } from 'next/og';
import { createClient } from '@supabase/supabase-js';
import { OG_SIZE, OgCard } from '../../../lib/og.jsx';

export const alt = 'Zura Hack hackathon';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const runtime = 'edge';
export const revalidate = 300;

const FORMATS = { online: 'Online', in_person: 'In-person', both: 'Online + in-person' };

function dates(h) {
  if (!h.starts_at || !h.ends_at) return 'TBA';
  const f = (v, o) => new Intl.DateTimeFormat('en-GB', { timeZone: h.timezone || 'Africa/Lagos', ...o }).format(new Date(v));
  const sameMonth = f(h.starts_at, { month: 'short' }) === f(h.ends_at, { month: 'short' });
  return sameMonth
    ? `${f(h.starts_at, { day: 'numeric' })}–${f(h.ends_at, { day: 'numeric', month: 'short' })}`
    : `${f(h.starts_at, { day: 'numeric', month: 'short' })} – ${f(h.ends_at, { day: 'numeric', month: 'short' })}`;
}

export default async function Image({ params }) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { data: h } = await supabase
    .from('hackathons')
    .select('name,summary,format,starts_at,ends_at,timezone,prize_pool,x_hashtag,status,tracks!tracks_hackathon_id_fkey(prize)')
    .eq('slug', params.slug)
    .maybeSingle();
  if (!h) return new ImageResponse(<OgCard kicker="HACKATHON" title="Zura Hack" />, size);
  const prize = h.prize_pool || h.tracks?.find((t) => t.prize)?.prize;
  const kicker = h.status === 'completed' || h.status === 'archived' ? 'RESULTS OUT' : h.status === 'live' ? 'LIVE NOW' : h.status === 'judging' ? 'JUDGING' : 'REGISTRATION OPEN';
  return new ImageResponse(
    <OgCard
      kicker={kicker}
      title={h.name}
      subtitle={h.summary || undefined}
      facts={[['Dates', dates(h)], ['Format', FORMATS[h.format] || 'TBA'], ...(prize ? [['Prize', prize]] : []), ['Cost', 'Free']]}
      tag={`#${h.x_hashtag || 'zurahack'}`}
    />,
    size,
  );
}
