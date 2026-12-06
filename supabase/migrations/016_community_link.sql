-- WhatsApp (or any) community link per hackathon. Kept in its own table with no
-- public access, so only registered participants see it: in their welcome and
-- reminder emails, on the event page once registered, and in their workspace.

create table if not exists public.hackathon_community (
  hackathon_id uuid primary key references public.hackathons(id) on delete cascade,
  url text not null check (url ~ '^https://[^\s]+$' and length(url) <= 500),
  updated_at timestamptz not null default now()
);
alter table public.hackathon_community enable row level security;
revoke all on public.hackathon_community from anon, authenticated;

-- The link for a hackathon, only for people registered for it (or staff).
create or replace function public.my_community_url(p_hackathon uuid)
returns text language sql stable security definer set search_path = public as $$
  select c.url from public.hackathon_community c
  where c.hackathon_id = p_hackathon and (public.is_registered(p_hackathon) or public.is_staff());
$$;
revoke all on function public.my_community_url(uuid) from public, anon;
grant execute on function public.my_community_url(uuid) to authenticated;


create or replace function public.email_html(p jsonb)
returns text language plpgsql immutable as $$
declare
  f_sans text := 'Helvetica Neue,Helvetica,Arial,sans-serif';
  f_mono text := 'SFMono-Regular,Menlo,Consolas,Courier New,monospace';
  body text := '';
  x jsonb;
  n integer;
begin
  -- community invite, first thing after the intro
  if coalesce(p ->> 'community_url', '') <> '' then
    body := '<tr><td style="padding:28px 40px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d4ff3d;border:2px solid #080808;border-collapse:collapse;"><tr><td style="padding:22px 22px 24px;">'
      || '<div style="font:700 10px/1.4 ' || f_mono || ';letter-spacing:1.4px;text-transform:uppercase;color:#080808;">&#9679;&nbsp; Do this first</div>'
      || '<div style="font:800 22px/1.2 ' || f_sans || ';letter-spacing:-0.4px;color:#080808;padding-top:8px;">Join the WhatsApp community</div>'
      || '<div style="font:400 15px/1.55 ' || f_sans || ';color:#2b2b29;padding-top:6px;">' || public.h(coalesce(nullif(p ->> 'community_text', ''), 'Announcements, team matching and help from the organizers all happen here. Join now so you don''t miss anything.')) || '</div>'
      || '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:16px;"><tr><td style="background:#080808;">'
      || '<a href="' || public.h(p ->> 'community_url') || '" style="display:inline-block;padding:15px 24px;font:700 15px/1 ' || f_sans || ';color:#ffffff;text-decoration:none;">Join on WhatsApp&nbsp;&nbsp;<span style="color:#d4ff3d;">&rarr;</span></a></td></tr></table>'
      || '<div style="padding-top:12px;font:400 12px/1.5 ' || f_sans || ';color:#2b2b29;">Or open <a href="' || public.h(p ->> 'community_url') || '" style="color:#080808;word-break:break-all;">' || public.h(p ->> 'community_url') || '</a></div>'
      || '</td></tr></table></td></tr>';
  end if;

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

create or replace function public.email_text(p jsonb)
returns text language plpgsql immutable as $$
declare
  t text;
  x jsonb;
  n integer := 0;
begin
  t := upper(coalesce(p ->> 'kicker', '')) || E'\n\n' || coalesce(p ->> 'title', '') || E'\n\n';
  if coalesce(p ->> 'intro', '') <> '' then t := t || (p ->> 'intro') || E'\n\n'; end if;
  if coalesce(p ->> 'community_url', '') <> '' then t := t || 'JOIN THE WHATSAPP COMMUNITY: ' || (p ->> 'community_url') || E'\n\n'; end if;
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
          when 'noteam' then 'You don''t have a team yet. ' || case when h.min_team_size = 1 then 'Go solo or join one in two clicks' else 'Join or create one now' end || ', then submit before the deadline.'
          else 'Your project isn''t submitted yet. Unsubmitted projects can''t be judged.' end,
        'rows', jsonb_build_array(
          jsonb_build_array('Deadline', public.email_when(close_at, h.timezone)),
          jsonb_build_array('Team', coalesce(r.team, 'Not in a team yet')),
          jsonb_build_array('Status', case variant when 'done' then 'Submitted' when 'noteam' then 'Not started' else 'Not submitted' end)
        ),
        'steps', case when variant = 'done' then '[]'::jsonb else public.submission_steps(h) end,
        'cta_label', case variant when 'done' then 'Review your project' when 'noteam' then 'Form a team' else 'Submit your project' end,
        'cta_url', public.email_site() || '/dashboard/' || h.slug,
        'community_url', (select c.url from public.hackathon_community c where c.hackathon_id = h.id),
        'reason', 'You are getting this email because you registered for ' || h.name || '.'
      ));
    end loop;
  end loop;
end;
$$;

create or replace function public.my_workspace(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
  v_team uuid;
begin
  if auth.uid() is null then return null; end if;
  select * into h from public.hackathons where slug = p_slug and status <> 'draft';
  if not found then return null; end if;
  select team_id into v_team from public.team_members where hackathon_id = h.id and user_id = auth.uid();

  return jsonb_build_object(
    'hackathon', jsonb_build_object(
      'id', h.id, 'slug', h.slug, 'name', h.name, 'status', h.status, 'timezone', h.timezone,
      'starts_at', h.starts_at, 'ends_at', h.ends_at, 'submission_closes_at', coalesce(h.submission_closes_at, h.ends_at),
      'min_team_size', h.min_team_size, 'max_team_size', h.max_team_size,
      'fields', jsonb_build_object(
        'tagline', public.sub_field(h, 'tagline'), 'description', public.sub_field(h, 'description'),
        'repo', public.sub_field(h, 'repo'), 'video', public.sub_field(h, 'video'), 'demo', public.sub_field(h, 'demo'),
        'x_post', public.sub_field(h, 'x_post')
      ),
      'video_max_minutes', h.video_max_minutes,
      'submission_note', h.submission_note,
      'x_hashtag', h.x_hashtag, 'x_handle', h.x_handle,
      'community_url', case when public.is_registered(h.id) then (select c.url from public.hackathon_community c where c.hackathon_id = h.id) end,
      'tracks', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by position) from public.tracks where hackathon_id = h.id), '[]'::jsonb)
    ),
    'registered', public.is_registered(h.id),
    'build_open', public.build_open(h.id),
    'team', case when v_team is null then null else (
      select jsonb_build_object(
        'id', t.id, 'name', t.name, 'invite_code', t.invite_code, 'is_open', t.is_open,
        'is_lead', exists (select 1 from public.team_members where team_id = t.id and user_id = auth.uid() and is_lead),
        'members', (
          select jsonb_agg(jsonb_build_object(
            'user_id', m.user_id, 'is_lead', m.is_lead, 'is_me', m.user_id = auth.uid(),
            'name', coalesce(p.display_name, r.name, 'Builder'), 'username', p.username, 'craft', p.craft, 'level', p.level
          ) order by m.is_lead desc, m.joined_at)
          from public.team_members m
          left join public.profiles p on p.id = m.user_id
          left join public.registrations r on r.user_id = m.user_id and r.hackathon_id = t.hackathon_id
          where m.team_id = t.id
        )
      ) from public.teams t where t.id = v_team
    ) end,
    'project', (select to_jsonb(pr) from public.projects pr where pr.team_id = v_team and pr.hackathon_id = h.id)
  );
end;
$$;

create or replace function public.admin_hackathons()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(to_jsonb(h) || jsonb_build_object(
      'community_url', (select c.url from public.hackathon_community c where c.hackathon_id = h.id),
      'tracks', coalesce((select jsonb_agg(to_jsonb(t) order by t.position) from public.tracks t where t.hackathon_id = h.id), '[]'::jsonb),
      'criteria', coalesce((select jsonb_agg(to_jsonb(r) order by r.position) from public.rubrics r where r.hackathon_id = h.id), '[]'::jsonb),
      'scored', exists (select 1 from public.scores s join public.projects pr on pr.id = s.project_id where pr.hackathon_id = h.id),
      'registrations', (select count(*) from public.registrations r where r.hackathon_id = h.id and r.status <> 'cancelled'),
      'submitted', (select count(*) from public.projects pr where pr.hackathon_id = h.id and pr.status in ('submitted', 'under_review', 'winner'))
    ) order by h.starts_at desc nulls first)
    from public.hackathons h
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_save_hackathon(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_slug text := lower(btrim(coalesce(p ->> 'slug', '')));
  v_status text := coalesce(nullif(p ->> 'status', ''), 'draft');
  v_reg_open timestamptz := nullif(p ->> 'registration_opens_at', '')::timestamptz;
  v_reg_close timestamptz := nullif(p ->> 'registration_closes_at', '')::timestamptz;
  v_start timestamptz := nullif(p ->> 'starts_at', '')::timestamptz;
  v_end timestamptz := nullif(p ->> 'ends_at', '')::timestamptz;
  v_sub_close timestamptz := nullif(p ->> 'submission_closes_at', '')::timestamptz;
  v_min integer := coalesce(nullif(p ->> 'min_team_size', '')::integer, 1);
  v_max integer := coalesce(nullif(p ->> 'max_team_size', '')::integer, 4);
  v_video integer := nullif(p ->> 'video_max_minutes', '')::integer;
  v_fields jsonb := '{}'::jsonb;
  v_tag text := lower(ltrim(btrim(coalesce(nullif(p ->> 'x_hashtag', ''), 'zurahack')), '#'));
  v_handle text := ltrim(btrim(coalesce(nullif(p ->> 'x_handle', ''), 'zura_hack')), '@');
  v_faqs jsonb := '[]'::jsonb;
  k text;
  tr jsonb;
  keep uuid[] := '{}';
  v_row uuid;
  i integer := 0;
  total_weight numeric := 0;
begin
  perform public.require_staff();
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'URL slug can only use lowercase letters, numbers and dashes.'; end if;
  if length(btrim(coalesce(p ->> 'name', ''))) < 3 then raise exception 'Add a hackathon name (3 characters or more).'; end if;
  if coalesce(p ->> 'format', '') not in ('in_person', 'online', 'both') then raise exception 'Pick a format.'; end if;
  if v_status not in ('draft', 'published', 'registration_open', 'live', 'judging', 'completed', 'archived') then raise exception 'Pick a status.'; end if;
  if p ->> 'format' <> 'online' and v_status <> 'draft' and length(btrim(coalesce(p ->> 'venue_name', ''))) = 0 then
    raise exception 'Add a venue for an in-person event.';
  end if;

  -- Dates must be in order. Drafts can be saved with gaps; published events need them all.
  if v_status <> 'draft' and (v_reg_open is null or v_reg_close is null or v_start is null or v_end is null or v_sub_close is null) then
    raise exception 'Set every date before publishing.';
  end if;
  if v_reg_open > v_reg_close then raise exception 'Registration must open before it closes.'; end if;
  if v_start >= v_end then raise exception 'Kickoff must be before the event ends.'; end if;
  if v_sub_close <= v_start then raise exception 'Submissions must close after kickoff.'; end if;
  if v_sub_close > v_end then raise exception 'Submissions must close by the time the event ends.'; end if;
  if v_reg_open > v_start then raise exception 'Registration must open before kickoff.'; end if;

  if v_min < 1 or v_max > 10 or v_min > v_max then raise exception 'Team size must be between 1 and 10, with the minimum no bigger than the maximum.'; end if;
  if v_video is not null and (v_video < 1 or v_video > 30) then raise exception 'Video length must be 1 to 30 minutes.'; end if;

  foreach k in array array['tagline', 'description', 'repo', 'video', 'demo', 'x_post'] loop
    v_fields := v_fields || jsonb_build_object(k, case when p -> 'submission_fields' ->> k in ('required', 'optional', 'off')
      then p -> 'submission_fields' ->> k else case when k = 'demo' then 'optional' when k = 'x_post' then 'off' else 'required' end end);
  end loop;
  if v_tag !~ '^[a-z0-9_]{2,40}$' then raise exception 'The X hashtag can only use letters, numbers and underscores.'; end if;
  if v_handle !~ '^[A-Za-z0-9_]{1,15}$' then raise exception 'The X handle must be a valid username (up to 15 letters, numbers or underscores).'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('q', btrim(f ->> 'q'), 'a', btrim(coalesce(f ->> 'a', ''))) ), '[]'::jsonb) into v_faqs
  from jsonb_array_elements(coalesce(p -> 'faqs', '[]'::jsonb)) f
  where length(btrim(coalesce(f ->> 'q', ''))) > 0;
  if jsonb_array_length(v_faqs) > 30 then raise exception 'Keep the FAQ to 30 questions or fewer.'; end if;
  if length(coalesce(p ->> 'rules', '')) > 10000 then raise exception 'Rules must be 10,000 characters or fewer.'; end if;

  begin
    if v_id is null then
      insert into public.hackathons (slug, name, status, format) values (v_slug, btrim(p ->> 'name'), v_status, p ->> 'format')
      returning id into v_id;
    end if;
    update public.hackathons set
      slug = v_slug, name = btrim(p ->> 'name'),
      summary = nullif(btrim(coalesce(p ->> 'summary', '')), ''),
      description = nullif(btrim(coalesce(p ->> 'description', '')), ''),
      status = v_status, format = p ->> 'format',
      timezone = coalesce(nullif(p ->> 'timezone', ''), 'Africa/Lagos'),
      venue_name = nullif(btrim(coalesce(p ->> 'venue_name', '')), ''),
      venue_address = nullif(btrim(coalesce(p ->> 'venue_address', '')), ''),
      starts_at = v_start, ends_at = v_end,
      registration_opens_at = v_reg_open, registration_closes_at = v_reg_close,
      submission_opens_at = v_start, submission_closes_at = v_sub_close,
      min_team_size = v_min, max_team_size = v_max,
      submission_fields = v_fields, video_max_minutes = v_video,
      submission_note = nullif(btrim(coalesce(p ->> 'submission_note', '')), ''),
      prize_pool = nullif(btrim(coalesce(p ->> 'prize_pool', '')), ''),
      rules = nullif(btrim(coalesce(p ->> 'rules', '')), ''),
      faqs = v_faqs,
      x_hashtag = v_tag, x_handle = v_handle,
      updated_at = now()
    where id = v_id;
    if not found then raise exception 'Hackathon not found.'; end if;
  exception when unique_violation then
    raise exception 'Another hackathon already uses that URL slug.';
  end;

  -- Community link (private: only registrants see it)
  if p ? 'community_url' then
    if nullif(btrim(coalesce(p ->> 'community_url', '')), '') is null then
      delete from public.hackathon_community where hackathon_id = v_id;
    elsif btrim(p ->> 'community_url') !~ '^https://[^\s]+$' or length(btrim(p ->> 'community_url')) > 500 then
      raise exception 'The community link must start with https://';
    else
      insert into public.hackathon_community (hackathon_id, url) values (v_id, btrim(p ->> 'community_url'))
      on conflict (hackathon_id) do update set url = excluded.url, updated_at = now();
    end if;
  end if;

  -- Tracks
  for tr in select * from jsonb_array_elements(coalesce(p -> 'tracks', '[]'::jsonb)) loop
    if length(btrim(coalesce(tr ->> 'name', ''))) = 0 then continue; end if;
    i := i + 1;
    v_row := nullif(tr ->> 'id', '')::uuid;
    if v_row is not null and exists (select 1 from public.tracks where id = v_row and hackathon_id = v_id) then
      update public.tracks set name = btrim(tr ->> 'name'), description = nullif(btrim(coalesce(tr ->> 'description', '')), ''),
        prize = nullif(btrim(coalesce(tr ->> 'prize', '')), ''), position = i
      where id = v_row;
    else
      insert into public.tracks (hackathon_id, slug, name, description, prize, position)
      values (v_id, trim(both '-' from regexp_replace(lower(btrim(tr ->> 'name')), '[^a-z0-9]+', '-', 'g')) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4),
              btrim(tr ->> 'name'), nullif(btrim(coalesce(tr ->> 'description', '')), ''), nullif(btrim(coalesce(tr ->> 'prize', '')), ''), i)
      returning id into v_row;
    end if;
    keep := keep || v_row;
  end loop;
  if v_status <> 'draft' and i = 0 then raise exception 'Add at least one track before publishing.'; end if;
  update public.projects set track_id = null where hackathon_id = v_id and track_id is not null and not (track_id = any (keep));
  delete from public.tracks where hackathon_id = v_id and not (id = any (keep));

  -- Judging criteria, locked once scoring starts.
  if p ? 'criteria' then
    if exists (select 1 from public.scores s join public.projects pr on pr.id = s.project_id where pr.hackathon_id = v_id) then
      null; -- keep the criteria judges already scored against
    else
      keep := '{}'; i := 0;
      for tr in select * from jsonb_array_elements(coalesce(p -> 'criteria', '[]'::jsonb)) loop
        if length(btrim(coalesce(tr ->> 'name', ''))) = 0 then continue; end if;
        i := i + 1;
        if coalesce(nullif(tr ->> 'weight', '')::numeric, 0) <= 0 then raise exception 'Each judging criterion needs a weight above 0.'; end if;
        total_weight := total_weight + (tr ->> 'weight')::numeric;
        v_row := nullif(tr ->> 'id', '')::uuid;
        if v_row is not null and exists (select 1 from public.rubrics where id = v_row and hackathon_id = v_id) then
          update public.rubrics set name = btrim(tr ->> 'name'), description = nullif(btrim(coalesce(tr ->> 'description', '')), ''),
            weight = (tr ->> 'weight')::numeric, position = i
          where id = v_row;
        else
          insert into public.rubrics (hackathon_id, name, description, weight, position, max_score)
          values (v_id, btrim(tr ->> 'name'), nullif(btrim(coalesce(tr ->> 'description', '')), ''), (tr ->> 'weight')::numeric, i, 10)
          returning id into v_row;
        end if;
        keep := keep || v_row;
      end loop;
      if i = 0 then raise exception 'Add at least one judging criterion.'; end if;
      if i > 8 then raise exception 'Use 8 judging criteria or fewer.'; end if;
      delete from public.rubrics where hackathon_id = v_id and not (id = any (keep));
    end if;
  end if;

  return v_id;
end;
$$;

create or replace function public.admin_duplicate_hackathon(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  src public.hackathons%rowtype;
  v_id uuid;
  v_slug text;
  n integer := 1;
begin
  perform public.require_staff();
  select * into src from public.hackathons where id = p_id;
  if not found then raise exception 'Hackathon not found.'; end if;
  v_slug := src.slug || '-copy';
  while exists (select 1 from public.hackathons where slug = v_slug) loop
    n := n + 1; v_slug := src.slug || '-copy-' || n;
  end loop;
  insert into public.hackathons (slug, name, summary, description, status, format, timezone, venue_name, venue_address, rules,
    min_team_size, max_team_size, submission_fields, video_max_minutes, submission_note, prize_pool, faqs, x_hashtag, x_handle)
  values (v_slug, src.name || ' (copy)', src.summary, src.description, 'draft', src.format, src.timezone, src.venue_name, src.venue_address, src.rules,
    src.min_team_size, src.max_team_size, src.submission_fields, src.video_max_minutes, src.submission_note, src.prize_pool, src.faqs, src.x_hashtag, src.x_handle)
  returning id into v_id;
  insert into public.tracks (hackathon_id, slug, name, description, prize, position)
  select v_id, slug, name, description, prize, position from public.tracks where hackathon_id = p_id;
  delete from public.rubrics where hackathon_id = v_id; -- replace the seeded defaults
  insert into public.rubrics (hackathon_id, name, description, weight, position, max_score)
  select v_id, name, description, weight, position, max_score from public.rubrics where hackathon_id = p_id;
  insert into public.hackathon_community (hackathon_id, url)
  select v_id, url from public.hackathon_community where hackathon_id = p_id;
  return v_id;
end;
$$;
