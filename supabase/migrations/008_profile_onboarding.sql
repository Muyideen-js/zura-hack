-- Account-first registration: participants sign up, complete a profile, then join events.

-- 1. Profile fields collected during onboarding.
alter table public.profiles add column if not exists craft text;
alter table public.profiles add column if not exists level text;
alter table public.profiles add column if not exists onboarded_at timestamptz;

grant update (display_name, phone, bio, skills, craft, level, onboarded_at) on public.profiles to authenticated;

-- 2. Only signed-in participants can register, only for themselves, using their verified email.
drop policy if exists "Anyone can register during the registration window" on public.registrations;
drop policy if exists "Participants can register during the registration window" on public.registrations;

create policy "Participants can register during the registration window"
  on public.registrations for insert to authenticated with check (
    user_id = auth.uid()
    and lower(email) = lower(auth.jwt() ->> 'email')
    and exists (
      select 1
      from public.hackathons h
      where h.id = hackathon_id
        and h.status in ('published', 'registration_open')
        and (h.registration_opens_at is null or h.registration_opens_at <= now())
        and (h.registration_closes_at is null or h.registration_closes_at >= now())
    )
  );

revoke insert on public.registrations from anon;
grant insert, select on public.registrations to authenticated;
