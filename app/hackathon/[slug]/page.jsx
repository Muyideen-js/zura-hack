import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import Hackathon from '../../../src/site-pages/Hackathon.jsx';
import { DISCORD_EVENT, DISCORD_INVITE, discordConfig } from '../../../lib/discord.js';
import { JsonLd, eventSchema } from '../../../lib/seo.jsx';

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { data: event } = await supabase.from('hackathons').select('name,summary').eq('slug', params.slug).maybeSingle();
  const title = event?.name || 'Hackathon';
  const description = event?.summary || 'A Zura Hack hackathon.';
  return {
    title,
    description,
    alternates: { canonical: `/hackathon/${params.slug}` },
    openGraph: { title, description, type: 'website', siteName: 'Zura Hack', url: `/hackathon/${params.slug}` },
    twitter: { card: 'summary_large_image', site: '@zura_hack', title, description },
  };
}

export default async function Page({ params }) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const { data: event } = await supabase
    .from('hackathons')
    .select('*, tracks!tracks_hackathon_id_fkey(*)')
    .eq('slug', params.slug)
    .maybeSingle();

  if (!event) notFound();
  const [{ data: showcase }, { data: criteria }] = await Promise.all([
    supabase.rpc('hackathon_showcase', { p_slug: params.slug }),
    supabase.from('rubrics').select('name,description,weight,position').eq('hackathon_id', event.id).order('position'),
  ]);
  return (
    <>
      <JsonLd data={eventSchema(event)} />
      <Hackathon discordInvite={event.slug === DISCORD_EVENT && discordConfig() ? DISCORD_INVITE : null} event={event} criteria={criteria || []} showcase={showcase || { projects: [], winners: [] }} />
    </>
  );
}
