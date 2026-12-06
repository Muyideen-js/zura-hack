-- Transactional emails sent from the database through Resend.
--
-- Triggers write rendered emails to public.email_outbox. A pg_cron job sends
-- pending rows in batches every minute via pg_net and retries failures.
--
-- Requires the Resend API key in Vault (run once, outside this file):
--   select vault.create_secret('<RESEND_API_KEY>', 'resend_api_key', 'Resend sending key');

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ===================================================================
-- Outbox
-- ===================================================================

create table if not exists public.email_outbox (
  id bigserial primary key,
  dedupe_key text not null unique,
  kind text not null,
  hackathon_id uuid references public.hackathons(id) on delete set null,
  to_email text not null,
  subject text not null,
  html text not null,
  text_body text not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0,
  request_id bigint,
  dispatched_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists email_outbox_pending_idx on public.email_outbox (status, id);

alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;

-- ===================================================================
-- Rendering
-- ===================================================================

create or replace function public.email_site()
returns text language sql immutable as $$ select 'https://www.zura.com.ng' $$;

create or replace function public.h(t text)
returns text language sql immutable as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;');
$$;

create or replace function public.email_when(ts timestamptz, tz text default 'Africa/Lagos')
returns text language sql stable as $$
  select case when ts is null then 'TBA' else
    to_char(ts at time zone coalesce(tz, 'Africa/Lagos'), 'FMDy FMDD Mon, FMHH12:MI ')
    || lower(to_char(ts at time zone coalesce(tz, 'Africa/Lagos'), 'AM'))
    || ' ' || case coalesce(tz, 'Africa/Lagos') when 'Africa/Lagos' then 'WAT' else tz end
  end;
$$;

-- One layout for every email. All text fields are escaped here.
-- p: subject, preheader, kicker, title, intro, rows [[label, value]], steps [[title, text]],
--    items [{label, title, sub}], quotes [text], cta_label, cta_url, outro, reason
create or replace function public.email_html(p jsonb)
returns text language plpgsql immutable as $$
declare
  f_sans text := 'Helvetica Neue,Helvetica,Arial,sans-serif';
  f_mono text := 'SFMono-Regular,Menlo,Consolas,Courier New,monospace';
  body text := '';
  x jsonb;
  n integer;
begin
  -- details table
  if jsonb_array_length(coalesce(p -> 'rows', '[]')) > 0 then
    body := body || '<tr><td style="padding:28px 40px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e4e3dc;border-collapse:collapse;">';
    n := 0;
    for x in select * from jsonb_array_elements(p -> 'rows') loop
      body := body || '<tr><td style="padding:13px 16px;' || case when n > 0 then 'border-top:1px solid #e4e3dc;' else '' end
        || 'font:600 10px/1.4 ' || f_mono || ';letter-spacing:1.2px;text-transform:uppercase;color:#8a8984;width:38%;vertical-align:top;">' || public.h(x ->> 0)
        || '</td><td style="padding:12px 16px;' || case when n > 0 then 'border-top:1px solid #e4e3dc;' else '' end
        || 'font:600 15px/1.4 ' || f_sans || ';color:#080808;text-align:right;">' || public.h(x ->> 1) || '</td></tr>';
      n := n + 1;
    end loop;
    body := body || '</table></td></tr>';
  end if;

  -- numbered steps
  if jsonb_array_length(coalesce(p -> 'steps', '[]')) > 0 then
    body := body || '<tr><td style="padding:28px 40px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">';
    n := 0;
    for x in select * from jsonb_array_elements(p -> 'steps') loop
      n := n + 1;
      body := body || '<tr><td style="width:44px;padding:0 0 18px;vertical-align:top;"><div style="width:32px;height:32px;line-height:32px;text-align:center;background:#080808;color:#d4ff3d;font:700 12px/32px ' || f_mono || ';">'
        || lpad(n::text, 2, '0') || '</div></td><td style="padding:2px 0 18px;vertical-align:top;"><div style="font:700 16px/1.3 ' || f_sans || ';color:#080808;">' || public.h(x ->> 0)
        || '</div><div style="font:400 14px/1.5 ' || f_sans || ';color:#5c5b57;padding-top:3px;">' || public.h(x ->> 1) || '</div></td></tr>';
    end loop;
    body := body || '</table></td></tr>';
  end if;

  -- highlighted items (winners)
  if jsonb_array_length(coalesce(p -> 'items', '[]')) > 0 then
    body := body || '<tr><td style="padding:28px 40px 0;">';
    n := 0;
    for x in select * from jsonb_array_elements(p -> 'items') loop
      body := body || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:10px;background:' || case when n = 0 then '#080808' else '#f6f5f0' end || ';"><tr><td style="padding:18px 20px;">'
        || '<div style="font:700 10px/1.4 ' || f_mono || ';letter-spacing:1.2px;text-transform:uppercase;color:' || case when n = 0 then '#d4ff3d' else '#8a8984' end || ';">' || public.h(x ->> 'label') || '</div>'
        || '<div style="font:700 20px/1.25 ' || f_sans || ';color:' || case when n = 0 then '#ffffff' else '#080808' end || ';padding-top:6px;">' || public.h(x ->> 'title') || '</div>'
        || case when coalesce(x ->> 'sub', '') <> '' then '<div style="font:400 14px/1.5 ' || f_sans || ';color:' || case when n = 0 then '#bdbcb6' else '#5c5b57' end || ';padding-top:4px;">' || public.h(x ->> 'sub') || '</div>' else '' end
        || '</td></tr></table>';
      n := n + 1;
    end loop;
    body := body || '</td></tr>';
  end if;

  -- quotes (judge feedback)
  if jsonb_array_length(coalesce(p -> 'quotes', '[]')) > 0 then
    body := body || '<tr><td style="padding:28px 40px 0;"><div style="font:700 10px/1.4 ' || f_mono || ';letter-spacing:1.2px;text-transform:uppercase;color:#8a8984;padding-bottom:10px;">Feedback from the judges</div>';
    for x in select * from jsonb_array_elements(p -> 'quotes') loop
      body := body || '<div style="border-left:3px solid #d4ff3d;background:#f6f5f0;padding:14px 16px;margin-bottom:10px;font:400 15px/1.55 ' || f_sans || ';color:#2b2b29;">' || replace(public.h(x #>> '{}'), E'\n', '<br>') || '</div>';
    end loop;
    body := body || '</td></tr>';
  end if;

  -- call to action
  if coalesce(p ->> 'cta_url', '') <> '' then
    body := body || '<tr><td style="padding:32px 40px 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#080808;">'
      || '<a href="' || public.h(p ->> 'cta_url') || '" style="display:inline-block;padding:17px 28px;font:700 16px/1 ' || f_sans || ';color:#ffffff;text-decoration:none;">'
      || public.h(p ->> 'cta_label') || '&nbsp;&nbsp;<span style="color:#d4ff3d;">&rarr;</span></a></td></tr></table>'
      || '<div style="padding-top:14px;font:400 12px/1.5 ' || f_sans || ';color:#8a8984;">Button not working? Open <a href="' || public.h(p ->> 'cta_url') || '" style="color:#5c5b57;word-break:break-all;">'
      || public.h(p ->> 'cta_url') || '</a></div></td></tr>';
  end if;

  if coalesce(p ->> 'outro', '') <> '' then
    body := body || '<tr><td style="padding:24px 40px 0;font:400 15px/1.6 ' || f_sans || ';color:#3d3d3a;">' || public.h(p ->> 'outro') || '</td></tr>';
  end if;

  return regexp_replace('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    || '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>' || public.h(p ->> 'subject') || '</title>'
    || '<style>@media (max-width:600px){.px{padding-left:22px!important;padding-right:22px!important}.ttl{font-size:28px!important;letter-spacing:-0.8px!important}.tag{display:none!important}.wrap{padding:0!important}}</style></head>'
    || '<body style="margin:0;padding:0;background:#ecebe5;-webkit-text-size-adjust:100%;">'
    || '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">' || public.h(p ->> 'preheader') || repeat('&#8199;&#65279;&#847; ', 40) || '</div>'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ecebe5;"><tr><td class="wrap" align="center" style="padding:32px 12px;">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;">'
    -- header
    || '<tr><td style="background:#080808;padding:22px 40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
    || '<td style="font:800 19px/1 ' || f_sans || ';letter-spacing:-0.4px;color:#ffffff;"><a href="' || public.email_site() || '" style="color:#ffffff;text-decoration:none;">Zura Hack</a></td>'
    || '<td class="tag" align="right" style="font:600 10px/1 ' || f_mono || ';letter-spacing:1.4px;text-transform:uppercase;color:#d4ff3d;">Build. Ship. Demo.</td>'
    || '</tr></table></td></tr>'
    || '<tr><td style="background:#d4ff3d;height:5px;line-height:5px;font-size:0;">&nbsp;</td></tr>'
    -- card
    || '<tr><td style="background:#ffffff;padding-bottom:40px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
    || '<tr><td style="padding:40px 40px 0;font:700 11px/1.4 ' || f_mono || ';letter-spacing:1.4px;text-transform:uppercase;color:#5c5b57;">'
    || '<span style="display:inline-block;width:8px;height:8px;background:#d4ff3d;border:1px solid #080808;margin-right:8px;vertical-align:1px;"></span>' || public.h(p ->> 'kicker') || '</td></tr>'
    || '<tr><td class="px ttl" style="padding:14px 40px 0;font:800 34px/1.08 ' || f_sans || ';letter-spacing:-1.2px;color:#080808;">' || public.h(p ->> 'title') || '</td></tr>'
    || case when coalesce(p ->> 'intro', '') <> '' then '<tr><td style="padding:16px 40px 0;font:400 16px/1.6 ' || f_sans || ';color:#3d3d3a;">' || public.h(p ->> 'intro') || '</td></tr>' else '' end
    || body
    || '</table></td></tr>'
    -- footer
    || '<tr><td style="padding:24px 40px 0;font:400 12px/1.6 ' || f_sans || ';color:#8a8984;">'
    || public.h(coalesce(p ->> 'reason', 'You are getting this email because you have a Zura Hack account.'))
    || '<br><a href="' || public.email_site() || '" style="color:#5c5b57;">zura.com.ng</a> &middot; <a href="mailto:hack@zura.com.ng" style="color:#5c5b57;">hack@zura.com.ng</a> &middot; <a href="https://x.com/zura_hack" style="color:#5c5b57;">@zura_hack</a></td></tr>'
    || '</table></td></tr></table></body></html>',
    '<td style="(padding:[0-9]+px 40px)', '<td class="px" style="\1', 'g');
end;
$$;

-- Plain-text version, for clients that block HTML and for better delivery.
create or replace function public.email_text(p jsonb)
returns text language plpgsql immutable as $$
declare
  t text;
  x jsonb;
  n integer := 0;
begin
  t := upper(coalesce(p ->> 'kicker', '')) || E'\n\n' || coalesce(p ->> 'title', '') || E'\n\n';
  if coalesce(p ->> 'intro', '') <> '' then t := t || (p ->> 'intro') || E'\n\n'; end if;
  for x in select * from jsonb_array_elements(coalesce(p -> 'rows', '[]')) loop t := t || (x ->> 0) || ': ' || (x ->> 1) || E'\n'; end loop;
  if jsonb_array_length(coalesce(p -> 'rows', '[]')) > 0 then t := t || E'\n'; end if;
  for x in select * from jsonb_array_elements(coalesce(p -> 'steps', '[]')) loop n := n + 1; t := t || n || '. ' || (x ->> 0) || ' - ' || (x ->> 1) || E'\n'; end loop;
  if n > 0 then t := t || E'\n'; end if;
  for x in select * from jsonb_array_elements(coalesce(p -> 'items', '[]')) loop t := t || (x ->> 'label') || ': ' || (x ->> 'title') || coalesce(' (' || nullif(x ->> 'sub', '') || ')', '') || E'\n'; end loop;
  for x in select * from jsonb_array_elements(coalesce(p -> 'quotes', '[]')) loop t := t || E'"' || (x #>> '{}') || E'"\n'; end loop;
  if coalesce(p ->> 'cta_url', '') <> '' then t := t || E'\n' || (p ->> 'cta_label') || ': ' || (p ->> 'cta_url') || E'\n'; end if;
  if coalesce(p ->> 'outro', '') <> '' then t := t || E'\n' || (p ->> 'outro') || E'\n'; end if;
  return t || E'\n--\nZura Hack · ' || public.email_site() || ' · hack@zura.com.ng';
end;
$$;

create or replace function public.email_enqueue(p_to text, p_kind text, p_dedupe text, p_hackathon uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_to, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return; end if;
  insert into public.email_outbox (dedupe_key, kind, hackathon_id, to_email, subject, html, text_body)
  values (p_dedupe, p_kind, p_hackathon, lower(p_to), p ->> 'subject', public.email_html(p), public.email_text(p))
  on conflict (dedupe_key) do nothing;
end;
$$;

create or replace function public.first_name(p_user uuid, p_fallback text default null)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(split_part(btrim(coalesce((select display_name from public.profiles where id = p_user), p_fallback, '')), ' ', 1), ''), 'there');
$$;

-- ===================================================================
-- Triggers
-- ===================================================================

-- 1. Welcome after joining a hackathon.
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
    'steps', jsonb_build_array(
      jsonb_build_array('Form your team', 'Create a team, join with an invite code, or go solo. Up to 4 builders.'),
      jsonb_build_array('Build from kickoff', 'Plan before, but write your code during the event.'),
      jsonb_build_array('Submit before the deadline', 'Name, one-liner, code repo and a demo video of 2 minutes or less.')
    ),
    'cta_label', 'Open your workspace',
    'cta_url', public.email_site() || '/dashboard/' || h.slug,
    'outro', 'Questions? Just reply to this email.',
    'reason', 'You are getting this email because you registered for ' || h.name || '.'
  ));
  return new;
end;
$$;

drop trigger if exists email_registration on public.registrations;
create trigger email_registration after insert on public.registrations
  for each row execute procedure public.email_on_registration();

-- 2. A teammate joined: tell everyone else on the team.
create or replace function public.email_on_team_join()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
  h public.hackathons%rowtype;
  m record;
  joiner text;
  joiner_craft text;
  size integer;
begin
  if new.is_lead then return new; end if; -- the creator, not a join
  select * into t from public.teams where id = new.team_id;
  select * into h from public.hackathons where id = t.hackathon_id;
  select coalesce(p.display_name, 'A new builder'), p.craft into joiner, joiner_craft from public.profiles p where p.id = new.user_id;
  joiner := coalesce(joiner, 'A new builder');
  select count(*) into size from public.team_members where team_id = t.id;
  for m in
    select u.email, tm.user_id from public.team_members tm join auth.users u on u.id = tm.user_id
    where tm.team_id = t.id and tm.user_id <> new.user_id
  loop
    perform public.email_enqueue(m.email, 'team_joined', 'team_joined:' || t.id || ':' || new.user_id || ':' || m.user_id, h.id, jsonb_build_object(
      'subject', joiner || ' joined ' || t.name,
      'preheader', 'Your team now has ' || size || ' of 4 builders.',
      'kicker', 'New teammate',
      'title', joiner || ' joined ' || t.name || '.',
      'intro', 'Hey ' || public.first_name(m.user_id) || ', your team just got stronger. Say hello and plan who builds what.',
      'rows', jsonb_build_array(
        jsonb_build_array('Teammate', joiner || coalesce(' · ' || joiner_craft, '')),
        jsonb_build_array('Team size', size || ' of 4'),
        jsonb_build_array('Hackathon', h.name),
        jsonb_build_array('Submissions close', public.email_when(coalesce(h.submission_closes_at, h.ends_at), h.timezone))
      ),
      'cta_label', 'Open your workspace',
      'cta_url', public.email_site() || '/dashboard/' || h.slug,
      'reason', 'You are getting this email because you are on team ' || t.name || ' at ' || h.name || '.'
    ));
  end loop;
  return new;
end;
$$;

drop trigger if exists email_team_join on public.team_members;
create trigger email_team_join after insert on public.team_members
  for each row execute procedure public.email_on_team_join();

-- 3. Project submitted: confirm to every team member (first submission only).
create or replace function public.email_on_submit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
  h public.hackathons%rowtype;
  track_name text;
  m record;
begin
  if new.status <> 'submitted' or new.submitted_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.submitted_at is not null then return new; end if;
  select * into t from public.teams where id = new.team_id;
  select * into h from public.hackathons where id = new.hackathon_id;
  select name into track_name from public.tracks where id = new.track_id;
  for m in select u.email, tm.user_id from public.team_members tm join auth.users u on u.id = tm.user_id where tm.team_id = t.id loop
    perform public.email_enqueue(m.email, 'submitted', 'submitted:' || new.id || ':' || m.user_id, h.id, jsonb_build_object(
      'subject', 'Submitted: ' || new.name,
      'preheader', 'Your project is in. You can keep editing until the deadline.',
      'kicker', 'Project submitted',
      'title', new.name || ' is in.',
      'intro', 'Nice work, ' || public.first_name(m.user_id) || '. Your team''s project is submitted for judging. You can keep improving it until the deadline.',
      'rows', jsonb_build_array(
        jsonb_build_array('Project', new.name),
        jsonb_build_array('Team', t.name),
        jsonb_build_array('Track', coalesce(track_name, 'Open')),
        jsonb_build_array('Submitted', public.email_when(new.submitted_at, h.timezone)),
        jsonb_build_array('Edits close', public.email_when(coalesce(h.submission_closes_at, h.ends_at), h.timezone))
      ),
      'cta_label', 'View your project',
      'cta_url', public.email_site() || '/dashboard/' || h.slug,
      'outro', 'Judging starts after the deadline. We''ll email you when results are out.',
      'reason', 'You are getting this email because you are on team ' || t.name || ' at ' || h.name || '.'
    ));
  end loop;
  return new;
end;
$$;

drop trigger if exists email_submit on public.projects;
create trigger email_submit after insert or update of status, submitted_at on public.projects
  for each row execute procedure public.email_on_submit();

-- 4. Added as a judge.
create or replace function public.email_on_judge()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
  v_email text;
begin
  select * into h from public.hackathons where id = new.hackathon_id;
  select email into v_email from auth.users where id = new.user_id;
  perform public.email_enqueue(v_email, 'judge_added', 'judge_added:' || h.id || ':' || new.user_id, h.id, jsonb_build_object(
    'subject', 'You''re judging ' || h.name,
    'preheader', 'Judging opens when submissions close.',
    'kicker', 'Judge invitation',
    'title', 'You''re a judge, ' || public.first_name(new.user_id) || '.',
    'intro', 'Thank you for judging ' || h.name || '. You''ll score each project on four criteria and can leave feedback for the teams.',
    'rows', jsonb_build_array(
      jsonb_build_array('Hackathon', h.name),
      jsonb_build_array('Judging opens', public.email_when(coalesce(h.submission_closes_at, h.ends_at), h.timezone)),
      jsonb_build_array('Criteria', 'Impact, Execution, Design, Pitch')
    ),
    'cta_label', 'Open judging',
    'cta_url', public.email_site() || '/judge?event=' || h.slug,
    'outro', 'You can preview projects before judging opens. Scores save as you go.',
    'reason', 'You are getting this email because an organizer added you as a judge for ' || h.name || '.'
  ));
  return new;
end;
$$;

drop trigger if exists email_judge on public.judges;
create trigger email_judge after insert on public.judges
  for each row execute procedure public.email_on_judge();

-- 5. Results published: every participant, with winners and their judge feedback.
create or replace function public.email_on_results()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  winners jsonb;
  r record;
  my_award text;
  quotes jsonb;
begin
  if new.status not in ('completed', 'archived') or old.status in ('completed', 'archived') then return new; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'label', w.title || coalesce(' · ' || w.prize, ''),
           'title', pr.name,
           'sub', t.name || coalesce(' · ' || nullif(pr.tagline, ''), '')
         ) order by w.position nulls last, w.title), '[]'::jsonb)
  into winners
  from public.winners w join public.projects pr on pr.id = w.project_id join public.teams t on t.id = pr.team_id
  where w.hackathon_id = new.id;

  for r in
    select distinct on (reg.user_id) reg.user_id, reg.email, reg.name, tm.team_id, pr.id as project_id, pr.name as project
    from public.registrations reg
    left join public.team_members tm on tm.hackathon_id = new.id and tm.user_id = reg.user_id
    left join public.projects pr on pr.team_id = tm.team_id and pr.status in ('submitted', 'under_review', 'winner')
    where reg.hackathon_id = new.id and reg.user_id is not null and reg.status <> 'cancelled'
  loop
    select string_agg(w.title, ' and ') into my_award from public.winners w where w.project_id = r.project_id;
    select coalesce(jsonb_agg(f.feedback), '[]'::jsonb) into quotes
    from (select distinct s.feedback from public.scores s where s.project_id = r.project_id and s.feedback is not null limit 5) f;

    perform public.email_enqueue(r.email, 'results', 'results:' || new.id || ':' || r.user_id, new.id, jsonb_build_object(
      'subject', case when my_award is not null then 'You won ' || my_award || ' at ' || new.name else 'Results are out: ' || new.name end,
      'preheader', case when my_award is not null then 'Congratulations to you and your team.' else 'See the winners and every project.' end,
      'kicker', case when my_award is not null then 'Winner' else 'Results' end,
      'title', case when my_award is not null then 'You won, ' || public.first_name(r.user_id, r.name) || '!' else 'The results are in.' end,
      'intro', case
        when my_award is not null then r.project || ' won ' || my_award || '. We''ll be in touch about your prize.'
        when r.project is not null then 'Thank you for building ' || r.project || ' at ' || new.name || '. Here are the winners.'
        else 'Thank you for joining ' || new.name || '. Here are the winners.' end,
      'items', winners,
      'quotes', quotes,
      'cta_label', 'See all projects',
      'cta_url', public.email_site() || '/hackathon/' || new.slug,
      'outro', 'Keep building. The next Zura Hack is coming.',
      'reason', 'You are getting this email because you took part in ' || new.name || '.'
    ));
  end loop;
  return new;
end;
$$;

drop trigger if exists email_results on public.hackathons;
create trigger email_results after update of status on public.hackathons
  for each row execute procedure public.email_on_results();

-- 6. Deadline reminder, 24 hours before submissions close (run by cron).
create or replace function public.email_queue_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
  r record;
  close_at timestamptz;
  variant text;
begin
  for h in
    select * from public.hackathons
    where status not in ('draft', 'judging', 'completed', 'archived')
      and coalesce(submission_closes_at, ends_at) between now() and now() + interval '24 hours'
  loop
    close_at := coalesce(h.submission_closes_at, h.ends_at);
    for r in
      select distinct on (reg.user_id) reg.user_id, reg.email, reg.name, t.name as team, pr.status as project_status, pr.name as project
      from public.registrations reg
      left join public.team_members tm on tm.hackathon_id = h.id and tm.user_id = reg.user_id
      left join public.teams t on t.id = tm.team_id
      left join public.projects pr on pr.team_id = tm.team_id
      where reg.hackathon_id = h.id and reg.user_id is not null and reg.status <> 'cancelled'
    loop
      variant := case when r.team is null then 'noteam' when r.project_status in ('submitted', 'under_review', 'winner') then 'done' else 'todo' end;
      perform public.email_enqueue(r.email, 'reminder', 'reminder24:' || h.id || ':' || r.user_id, h.id, jsonb_build_object(
        'subject', case variant when 'done' then 'Last call for edits: ' || h.name else '24 hours left to submit: ' || h.name end,
        'preheader', 'Submissions close ' || public.email_when(close_at, h.timezone) || '.',
        'kicker', 'Deadline in 24 hours',
        'title', case variant
          when 'done' then 'You''re submitted. Final polish time.'
          when 'noteam' then 'There''s still time, ' || public.first_name(r.user_id, r.name) || '.'
          else 'Submit ' || coalesce(r.project, 'your project') || ' today.' end,
        'intro', case variant
          when 'done' then coalesce(r.project, 'Your project') || ' is submitted. You can keep improving it until the deadline, then it locks for judging.'
          when 'noteam' then 'You don''t have a team yet. Go solo or join one in two clicks, then submit before the deadline.'
          else 'Your project isn''t submitted yet. Unsubmitted projects can''t be judged.' end,
        'rows', jsonb_build_array(
          jsonb_build_array('Deadline', public.email_when(close_at, h.timezone)),
          jsonb_build_array('Team', coalesce(r.team, 'Not in a team yet')),
          jsonb_build_array('Status', case variant when 'done' then 'Submitted' when 'noteam' then 'Not started' else 'Not submitted' end)
        ),
        'steps', case when variant = 'done' then '[]'::jsonb else jsonb_build_array(
          jsonb_build_array('Project name and one-liner', 'What it is, in one sentence.'),
          jsonb_build_array('Code repository link', 'GitHub, GitLab or similar.'),
          jsonb_build_array('Demo video', '2 minutes or less. A screen recording is fine.')
        ) end,
        'cta_label', case variant when 'done' then 'Review your project' when 'noteam' then 'Form a team' else 'Submit your project' end,
        'cta_url', public.email_site() || '/dashboard/' || h.slug,
        'reason', 'You are getting this email because you registered for ' || h.name || '.'
      ));
    end loop;
  end loop;
end;
$$;

-- ===================================================================
-- Sending
-- ===================================================================

create or replace function public.email_dispatch()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  api_key text;
  batch jsonb;
  ids bigint[];
  req bigint;
  resp record;
  o record;
begin
  -- Reconcile earlier batches with their HTTP responses.
  for o in select distinct request_id from public.email_outbox where status = 'sending' and request_id is not null loop
    select status_code, content, timed_out, error_msg into resp from net._http_response where id = o.request_id;
    if found then
      if resp.status_code between 200 and 299 then
        update public.email_outbox set status = 'sent', sent_at = now(), last_error = null where request_id = o.request_id and status = 'sending';
      else
        -- 429 = rate or daily limit: wait and resend without using up an attempt.
        update public.email_outbox
        set attempts = attempts + case when resp.status_code = 429 then 0 else 1 end,
            status = case when resp.status_code <> 429 and attempts + 1 >= 5 then 'failed' else 'pending' end,
            last_error = left(coalesce(resp.status_code::text, '') || ' ' || coalesce(resp.error_msg, resp.content, ''), 500),
            request_id = null
        where request_id = o.request_id and status = 'sending';
      end if;
    end if;
  end loop;
  -- Requests with no response after 15 minutes are retried.
  update public.email_outbox set status = 'pending', attempts = attempts + 1, request_id = null, last_error = 'No response'
  where status = 'sending' and dispatched_at < now() - interval '15 minutes'
    and request_id not in (select id from net._http_response);

  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'resend_api_key';
  if api_key is null then return; end if;

  -- Resend accepts up to 100 emails per batch request.
  select array_agg(id), jsonb_agg(jsonb_build_object(
           'from', 'Zura Hack <hack@zura.com.ng>',
           'reply_to', 'hack@zura.com.ng',
           'to', jsonb_build_array(to_email),
           'subject', subject,
           'html', html,
           'text', text_body
         ) order by id)
  into ids, batch
  from (select * from public.email_outbox where status = 'pending' order by id limit 50 for update skip locked) q;

  if ids is null then return; end if;

  req := net.http_post(
    url := 'https://api.resend.com/emails/batch',
    body := batch,
    headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
    timeout_milliseconds := 20000
  );
  update public.email_outbox set status = 'sending', request_id = req, dispatched_at = now() where id = any (ids);
end;
$$;

-- Organizer view of email delivery for a hackathon.
create or replace function public.admin_email_stats(p_hackathon uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return jsonb_build_object(
    'sent', (select count(*) from public.email_outbox where hackathon_id = p_hackathon and status = 'sent'),
    'pending', (select count(*) from public.email_outbox where hackathon_id = p_hackathon and status in ('pending', 'sending')),
    'failed', (select count(*) from public.email_outbox where hackathon_id = p_hackathon and status = 'failed')
  );
end;
$$;

-- ===================================================================
-- Access and schedules
-- ===================================================================

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'email_site()', 'h(text)', 'email_when(timestamptz, text)', 'email_html(jsonb)', 'email_text(jsonb)',
    'email_enqueue(text, text, text, uuid, jsonb)', 'first_name(uuid, text)', 'email_on_registration()',
    'email_on_team_join()', 'email_on_submit()', 'email_on_judge()', 'email_on_results()',
    'email_queue_reminders()', 'email_dispatch()'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
end $$;

revoke all on function public.admin_email_stats(uuid) from public, anon;
grant execute on function public.admin_email_stats(uuid) to authenticated;

select cron.unschedule(jobname) from cron.job where jobname in ('email-dispatch', 'email-deadline-reminders');
select cron.schedule('email-dispatch', '* * * * *', 'select public.email_dispatch()');
select cron.schedule('email-deadline-reminders', '*/15 * * * *', 'select public.email_queue_reminders()');
