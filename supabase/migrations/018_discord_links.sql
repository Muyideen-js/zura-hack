-- Discord account linked to a registration. Written only by the server after Discord has
-- confirmed who the person is (service role), so nobody can claim someone else's account.
-- Participants can read their own link; organizers see it in the console.

create table if not exists public.registration_discord (
  registration_id uuid primary key references public.registrations(id) on delete cascade,
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  discord_id text not null check (discord_id ~ '^[0-9]{15,22}$'),
  discord_username text not null,
  connected_at timestamptz not null default now(),
  unique (hackathon_id, discord_id)
);

alter table public.registration_discord enable row level security;
revoke all on public.registration_discord from anon, authenticated;
grant select on public.registration_discord to authenticated;
grant select, insert, update, delete on public.registration_discord to service_role;
grant select on public.registrations, public.hackathons to service_role;

drop policy if exists "Participants can view their own Discord link" on public.registration_discord;
create policy "Participants can view their own Discord link"
  on public.registration_discord for select to authenticated using (
    exists (select 1 from public.registrations r where r.id = registration_id and r.user_id = auth.uid())
  );

create or replace function public.admin_registrations(p_hackathon uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', r.name, 'email', r.email, 'phone', r.phone, 'format', r.format, 'role', r.role, 'level', r.level,
      'skills', r.skills, 'team_preference', r.team_preference, 'idea', r.idea, 'status', r.status,
      'created_at', r.created_at, 'team', t.name, 'discord_username', d.discord_username, 'discord_id', d.discord_id
    ) order by r.created_at)
    from public.registrations r
    left join public.team_members m on m.hackathon_id = r.hackathon_id and m.user_id = r.user_id
    left join public.teams t on t.id = m.team_id
    left join public.registration_discord d on d.registration_id = r.id
    where r.hackathon_id = p_hackathon
  ), '[]'::jsonb);
end;
$$;

select to_regclass('public.registration_discord') as created;
