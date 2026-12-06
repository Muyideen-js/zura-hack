import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import Hackathon from '../../../src/site-pages/Hackathon.jsx';

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { data: event } = await supabase.from('hackathons').select('name,summary').eq('slug', params.slug).maybeSingle();
  return { title: event?.name || 'Hackathon', description: event?.summary || 'Zura Hack hackathon' };
}

export default async function Page({ params }) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { data: event } = await supabase
    .from('hackathons')
    .select('*, tracks!tracks_hackathon_id_fkey(*)')
    .eq('slug', params.slug)
    .maybeSingle();

  if (!event) notFound();
  const { data: showcase } = await supabase.rpc('hackathon_showcase', { p_slug: params.slug });
  return <Hackathon event={event} showcase={showcase || { projects: [], winners: [] }} />;
}
