-- Participant identity and profile foundation.

-- 1. Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill profiles for any users created before this trigger existed.
insert into public.profiles (id, display_name, email)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)), u.email
from auth.users u
on conflict (id) do nothing;

-- 2. Profile access: users read their own profile and may edit only safe columns.
--    `role` and `email` are deliberately not updatable, so nobody can promote themselves.
alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, phone, bio, skills) on public.profiles to authenticated;

-- 3. Link registrations made before signing in (user_id is null) to the signed-in user,
--    matched on their verified email address.
create or replace function public.claim_my_registrations()
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  verified_email text;
  claimed integer;
begin
  select lower(u.email) into verified_email
  from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null;

  if verified_email is null then
    return 0;
  end if;

  update public.registrations r
  set user_id = auth.uid(), updated_at = now()
  where r.user_id is null and lower(r.email) = verified_email;

  get diagnostics claimed = row_count;
  return claimed;
end;
$$;

revoke all on function public.claim_my_registrations() from public, anon;
grant execute on function public.claim_my_registrations() to authenticated;
