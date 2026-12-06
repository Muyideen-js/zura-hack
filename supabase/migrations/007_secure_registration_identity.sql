-- Anonymous registrations may omit user_id; authenticated users may only attach themselves.

drop policy if exists "Anyone can register during the registration window" on public.registrations;

create policy "Anyone can register during the registration window"
  on public.registrations for insert with check (
    (user_id is null or user_id = auth.uid())
    and exists (
      select 1
      from public.hackathons h
      where h.id = hackathon_id
        and h.status in ('published', 'registration_open')
        and (h.registration_opens_at is null or h.registration_opens_at <= now())
        and (h.registration_closes_at is null or h.registration_closes_at >= now())
    )
  );
