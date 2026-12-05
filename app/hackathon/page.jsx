import { createClient } from '@supabase/supabase-js';
import Hackathon from '../../src/site-pages/Hackathon.jsx';

export const revalidate = 60;

export const metadata = {
  title: 'Zura Hack: Beta Edition',
  description: 'Join Zura Hack: Beta Edition, an online hackathon for builders everywhere.',
};

export default async function Page() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { data: event } = await supabase
    .from('hackathons')
    .select('*, tracks!tracks_hackathon_id_fkey(*)')
    .eq('slug', 'beta-edition')
    .maybeSingle();

  return <Hackathon event={event} />;
}
