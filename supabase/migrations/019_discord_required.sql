-- Discord is required for Beta Edition: everyone on a team must connect Discord before the team
-- can submit. Also emails every current registrant who hasn't connected yet.
-- Run this only after Connect Discord is set up and tested (docs/DISCORD_SETUP.md), since it
-- blocks submissions and sends the emails straight away.

alter table public.hackathons add column if not exists discord_required boolean not null default false;
update public.hackathons set discord_required = true where slug = 'beta-edition';

-- Blocks the first submit (not later edits) until every team member has connected Discord.
create or replace function public.require_discord_to_submit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  missing text;
begin
  if new.status <> 'submitted' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'submitted' then return new; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.projects where team_id = new.team_id and status = 'submitted') then return new; end if;
  if not exists (select 1 from public.hackathons where id = new.hackathon_id and discord_required) then return new; end if;

  select string_agg(public.first_name(m.user_id, r.name), ', ' order by r.name) into missing
  from public.team_members m
  left join public.registrations r on r.hackathon_id = m.hackathon_id and r.user_id = m.user_id
  left join public.registration_discord d on d.registration_id = r.id
  where m.team_id = new.team_id and d.registration_id is null;

  if missing is not null then
    raise exception 'Everyone on your team must connect Discord on the event page before you can submit. Not connected yet: %.', missing;
  end if;
  return new;
end;
$$;
revoke all on function public.require_discord_to_submit() from public, anon, authenticated;

drop trigger if exists require_discord_to_submit on public.projects;
create trigger require_discord_to_submit before insert or update on public.projects
  for each row execute function public.require_discord_to_submit();

-- Show it in the rules.
update public.hackathons
set rules = rtrim(rules, E'\n ') || E'\nEveryone on your team must connect Discord from the event page before you can submit. Use the Connect Discord button, not a plain invite link, so you get the Builder role.'
where slug = 'beta-edition' and rules not ilike '%connect discord%';

-- Welcome email for new registrants gets a Connect Discord step.
create or replace function public.email_on_registration()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
begin
  if new.user_id is null then return new; end if;
  select * into h from public.hackathons where id = new.hackathon_id;
  perform public.email_enqueue(new.email, 'welcome', 'welcome:' || new.id, h.id, jsonb_build_object(
    'subject', 'You''re in: ' || h.name,
    'preheader', 'Your spot is saved. Form your team before kickoff.',
    'kicker', 'Registration confirmed',
    'title', 'You''re in, ' || public.first_name(new.user_id, new.name) || '.',
    'intro', 'Your spot at ' || h.name || ' is saved. Here''s everything you need to get started.',
    'rows', jsonb_build_array(
      jsonb_build_array('Hackathon', h.name),
      jsonb_build_array('Format', case h.format when 'online' then 'Online' when 'in_person' then 'In-person' else 'Online + in-person' end),
      jsonb_build_array('Kickoff', public.email_when(h.starts_at, h.timezone)),
      jsonb_build_array('Submissions close', public.email_when(coalesce(h.submission_closes_at, h.ends_at), h.timezone))
    ),
    'steps', case when h.discord_required then jsonb_build_array(
      jsonb_build_array('Connect Discord', 'Open the event page and press Connect Discord. You join the server with the Builder role. Everyone on your team must do this before you can submit.')
    ) else '[]'::jsonb end || jsonb_build_array(
      jsonb_build_array('Form your team', 'Create a team or join one with an invite code. ' || public.team_size_label(h) || '.'),
      jsonb_build_array('Build from kickoff', 'Plan before, but write your code during the event.'),
      jsonb_build_array('Submit before the deadline', public.submission_summary(h))
    ),
    'community_url', (select c.url from public.hackathon_community c where c.hackathon_id = h.id),
    'cta_label', 'Open your workspace',
    'cta_url', public.email_site() || '/dashboard/' || h.slug,
    'outro', 'Questions? Just reply to this email.',
    'reason', 'You are getting this email because you registered for ' || h.name || '.'
  ));
  return new;
end;
$$;

-- Email everyone already registered who hasn't connected. Deduped, so running this again sends nothing new.
-- The outbox sends them over time and waits whenever the daily Resend limit is reached.
do $$
declare
  h public.hackathons%rowtype;
  r record;
begin
  select * into h from public.hackathons where slug = 'beta-edition';
  for r in
    select reg.* from public.registrations reg
    where reg.hackathon_id = h.id and reg.status <> 'cancelled' and reg.user_id is not null
      and not exists (select 1 from public.registration_discord d where d.registration_id = reg.id)
    order by reg.created_at
  loop
    perform public.email_enqueue(r.email, 'discord_invite', 'discord_invite:' || r.id, h.id, jsonb_build_object(
      'subject', 'Action needed: connect Discord for ' || h.name,
      'preheader', 'You need it to submit. It takes one minute.',
      'kicker', 'Action needed',
      'title', 'Connect your Discord, ' || public.first_name(r.user_id, r.name) || '.',
      'intro', h.name || ' now runs on Discord. Connect your account to join the server with the Builder role. Everyone on your team must connect before you can submit.',
      'steps', jsonb_build_array(
        jsonb_build_array('Open the event page', 'Sign in with the email you registered with.'),
        jsonb_build_array('Press Connect Discord', 'Approve on Discord. We add you to the server with the Builder role.'),
        jsonb_build_array('Tell your team', 'Each teammate connects their own account.')
      ),
      'rows', jsonb_build_array(
        jsonb_build_array('Submissions close', public.email_when(coalesce(h.submission_closes_at, h.ends_at), h.timezone))
      ),
      'cta_label', 'Connect Discord',
      'cta_url', public.email_site() || '/hackathon/' || h.slug || '#join',
      'outro', 'Use the button above, not a plain invite link. Joining from an invite link does not give you the Builder role.',
      'reason', 'You are getting this email because you registered for ' || h.name || '.'
    ));
  end loop;
end;
$$;

select
  (select count(*) from public.email_outbox where kind = 'discord_invite' and status = 'pending') as discord_emails_queued,
  (select discord_required from public.hackathons where slug = 'beta-edition') as discord_required;
