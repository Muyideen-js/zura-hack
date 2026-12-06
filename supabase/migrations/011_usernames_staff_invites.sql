-- Unique usernames, and staff roles granted by invite on email confirmation.

-- ===================================================================
-- Usernames: one per account, no two accounts share one (case-insensitive).
-- ===================================================================

alter table public.profiles add column if not exists username text;

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_]{3,20}$');

create unique index if not exists profiles_username_unique on public.profiles (lower(username));

grant update (username) on public.profiles to authenticated;

create or replace function public.username_reserved(p text)
returns boolean language sql immutable as $$
  select lower(p) = any (array[
    'admin', 'administrator', 'root', 'zura', 'zurahack', 'zura_hack', 'hack', 'support', 'help', 'team',
    'staff', 'organizer', 'organiser', 'judge', 'judges', 'mod', 'moderator', 'official', 'system', 'null', 'undefined'
  ]);
$$;

-- Block reserved names and stop a username being changed to someone else's.
create or replace function public.check_username()
returns trigger language plpgsql as $$
begin
  if new.username is not null then
    new.username := lower(btrim(new.username));
    if (tg_op = 'INSERT' or new.username is distinct from old.username) and public.username_reserved(new.username) then
      raise exception 'That username is reserved. Pick another.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_username on public.profiles;
create trigger profiles_username before insert or update of username on public.profiles
  for each row execute procedure public.check_username();

-- Live availability check for the profile form.
create or replace function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select lower(btrim(coalesce(p_username, ''))) ~ '^[a-z0-9_]{3,20}$'
    and not public.username_reserved(p_username)
    and not exists (
      select 1 from public.profiles
      where lower(username) = lower(btrim(p_username)) and id is distinct from auth.uid()
    );
$$;

revoke all on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;

-- ===================================================================
-- Staff invites: organizers are added by email (via SQL, never from the
-- site) and the role is applied once that email is confirmed.
-- ===================================================================

create table if not exists public.staff_invites (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('organizer', 'admin')),
  display_name text,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon, authenticated;

create or replace function public.apply_staff_invite()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  inv public.staff_invites%rowtype;
begin
  if new.email_confirmed_at is null then return new; end if;
  select * into inv from public.staff_invites where email = lower(new.email) and used_at is null;
  if not found then return new; end if;
  update public.profiles
  set role = inv.role,
      display_name = case when onboarded_at is null and inv.display_name is not null then inv.display_name else display_name end
  where id = new.id;
  update public.staff_invites set used_at = now() where email = inv.email;
  return new;
end;
$$;

revoke all on function public.apply_staff_invite() from public, anon, authenticated;

-- Runs after on_auth_user_created (alphabetical), so the profile exists.
drop trigger if exists on_auth_user_staff on auth.users;
create trigger on_auth_user_staff
  after insert or update of email_confirmed_at on auth.users
  for each row execute procedure public.apply_staff_invite();
