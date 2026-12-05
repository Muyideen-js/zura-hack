-- RLS policies are not enough by themselves: the API roles also need table grants.

grant select on public.hackathons to anon, authenticated;
grant select on public.tracks to anon, authenticated;
grant select on public.winners to anon, authenticated;
grant insert on public.registrations to anon, authenticated;
grant select on public.registrations to authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
