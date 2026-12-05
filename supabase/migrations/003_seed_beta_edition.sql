-- First live event for Zura Hack.
-- Assumptions: beta-edition, Africa/Lagos (WAT), full-day dates,
-- and one open track because exact times and named tracks were not provided.

do $$
declare
  event_id uuid;
begin
  insert into public.hackathons (
    slug, name, summary, description, status, format, timezone,
    starts_at, ends_at, registration_opens_at, registration_closes_at,
    submission_opens_at, submission_closes_at
  ) values (
    'beta-edition',
    'Zura Hack: Beta Edition',
    'An online hackathon for builders everywhere.',
    'Build something meaningful with developers, designers and founders from anywhere.',
    'registration_open',
    'online',
    'Africa/Lagos',
    '2026-12-07 00:00:00+01',
    '2026-12-20 23:59:00+01',
    '2026-12-07 00:00:00+01',
    '2026-12-20 23:59:00+01',
    '2026-12-07 00:00:00+01',
    '2026-12-20 23:59:00+01'
  )
  on conflict (slug) do update set
    name = excluded.name,
    summary = excluded.summary,
    description = excluded.description,
    status = excluded.status,
    format = excluded.format,
    timezone = excluded.timezone,
    starts_at = excluded.starts_at,
    ends_at = excluded.ends_at,
    registration_opens_at = excluded.registration_opens_at,
    registration_closes_at = excluded.registration_closes_at,
    submission_opens_at = excluded.submission_opens_at,
    submission_closes_at = excluded.submission_closes_at,
    updated_at = now()
  returning id into event_id;

  insert into public.tracks (hackathon_id, slug, name, description, prize, position)
  values (event_id, 'open-build', 'Open Build', 'Build anything meaningful. Surprise us.', '$1,000', 0)
  on conflict (hackathon_id, slug) do update set
    name = excluded.name,
    description = excluded.description,
    prize = excluded.prize,
    position = excluded.position;
end $$;
