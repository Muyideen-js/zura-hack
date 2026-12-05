-- Keep the public registration policy aligned with the event's date window.

drop policy if exists "Anyone can register for a non-draft hackathon" on public.registrations;

create policy "Anyone can register during the registration window"
  on public.registrations for insert with check (
    exists (
      select 1
      from public.hackathons h
      where h.id = hackathon_id
        and h.status in ('published', 'registration_open')
        and (h.registration_opens_at is null or h.registration_opens_at <= now())
        and (h.registration_closes_at is null or h.registration_closes_at >= now())
    )
  );
