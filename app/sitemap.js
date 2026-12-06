import { createClient } from '@supabase/supabase-js';

const SITE = 'https://www.zura.com.ng';

export const revalidate = 3600;

export default async function sitemap() {
  const pages = ['', '/hackathon', '/tracks', '/sponsors', '/code-of-conduct'].map((path) => ({
    url: `${SITE}${path}`,
    changeFrequency: path === '/hackathon' ? 'daily' : 'weekly',
    priority: path === '' ? 1 : 0.7,
  }));

  let events = [];
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    const { data } = await supabase.from('hackathons').select('slug,updated_at').neq('status', 'draft');
    events = (data || []).map((e) => ({ url: `${SITE}/hackathon/${e.slug}`, lastModified: e.updated_at, changeFrequency: 'daily', priority: 0.9 }));
  } catch {
    // The static pages are still listed if the database is unreachable.
  }
  return [...pages, ...events];
}
