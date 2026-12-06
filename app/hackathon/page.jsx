import { createClient } from '@supabase/supabase-js';
import Hackathons from '../../src/site-pages/Hackathons.jsx';

export const revalidate = 60;

export const metadata = {
  alternates: { canonical: '/hackathon' },
  title: 'Hackathons',
  description: 'Explore upcoming and past Zura Hack hackathons.',
};

export default async function Page() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { data: events } = await supabase
    .from('hackathons')
    .select('id,slug,name,summary,status,format,timezone,starts_at,ends_at,registration_opens_at,registration_closes_at,tracks!tracks_hackathon_id_fkey(prize)')
    .neq('status', 'draft')
    .order('starts_at', { ascending: true });

  return <Hackathons events={events || []} />;
}
