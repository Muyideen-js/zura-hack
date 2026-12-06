-- Demo videos are posted on X: teams submit the post link, and it must carry the
-- event hashtag and tag the event handle. Also adds site-wide console screens:
-- home stats, everyone with an account, newsletter, email log and staff.

create extension if not exists http with schema extensions;

-- ===================================================================
-- X post settings and project columns
-- ===================================================================

alter table public.hackathons
  add column if not exists x_hashtag text not null default 'zurahack',
  add column if not exists x_handle text not null default 'zura_hack';

alter table public.hackathons drop constraint if exists hackathons_x_check;
alter table public.hackathons add constraint hackathons_x_check
  check (x_hashtag ~ '^[a-z0-9_]{2,40}$' and x_handle ~ '^[A-Za-z0-9_]{1,15}$');

alter table public.hackathons alter column submission_fields set default
  '{"tagline":"required","description":"required","repo":"required","video":"off","demo":"optional","x_post":"required"}'::jsonb;

alter table public.projects
  add column if not exists x_post_url text,
  add column if not exists x_verified boolean,
  add column if not exists x_media boolean,
  add column if not exists x_checked_at timestamptz;

create unique index if not exists projects_x_post_unique on public.projects (hackathon_id, x_post_url) where x_post_url is not null;

-- Events made before this change keep their settings: no X field unless switched on.
create or replace function public.sub_field(h public.hackathons, k text)
returns text language sql stable as $$
  select coalesce(nullif(h.submission_fields ->> k, ''),
    case when k = 'demo' then 'optional' when k = 'x_post' then 'off' else 'required' end);
$$;

-- https://x.com/<user>/status/<id>, from any x.com / twitter.com post link. Null if it isn't one.
create or replace function public.x_post_normalize(p text)
returns text language sql immutable as $$
  select case when m is null then null else 'https://x.com/' || m[1] || '/status/' || m[2] end
  from (select regexp_match(btrim(coalesce(p, '')),
    '^(?:https?://)?(?:www\.|mobile\.)?(?:x|twitter)\.com/([A-Za-z0-9_]{1,15})/status(?:es)?/([0-9]{1,25})(?:[/?#].*)?$', 'i') as m) s;
$$;

-- Reads the public post through X's oEmbed endpoint.
-- status: ok | missing (with the missing tags) | not_found | unreachable. media: a photo or video is attached.
create or replace function public.x_post_check(p_url text, p_tag text, p_handle text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  r extensions.http_response;
  txt text;
  miss text[] := '{}';
  v_media boolean;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '8000');
  select * into r from extensions.http((
    'GET',
    'https://publish.x.com/oembed?omit_script=1&dnt=1&url=' || extensions.urlencode(p_url),
    array[extensions.http_header('User-Agent', 'ZuraHack/1.0 (+https://www.zura.com.ng)')],
    null, null)::extensions.http_request);
  if r.status in (400, 403, 404) then return jsonb_build_object('status', 'not_found'); end if;
  if r.status <> 200 then return jsonb_build_object('status', 'unreachable'); end if;

  -- Only the post text, not the author line under it.
  txt := coalesce(substring((r.content::jsonb ->> 'html') from '<p[^>]*>(.*)</p>'), '');
  v_media := txt ~* 'pic\.(twitter|x)\.com/';
  txt := regexp_replace(txt, '<[^>]+>', ' ', 'g');
  if txt !~* ('(^|[^a-z0-9_])#' || p_tag || '([^a-z0-9_]|$)') then miss := array_append(miss, '#' || p_tag); end if;
  if txt !~* ('(^|[^a-z0-9_])@' || p_handle || '([^a-z0-9_]|$)') then miss := array_append(miss, 'a tag for @' || p_handle); end if;
  if array_length(miss, 1) > 0 then
    return jsonb_build_object('status', 'missing', 'missing', array_to_string(miss, ' and '), 'media', v_media);
  end if;
  return jsonb_build_object('status', 'ok', 'media', v_media);
exception when others then
  return jsonb_build_object('status', 'unreachable');
end;
$$;

revoke all on function public.x_post_check(text, text, text) from public, anon, authenticated;

-- Organizers can re-check a post (e.g. one X was down for at submit time).
create or replace function public.admin_recheck_x(p_project uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  pr public.projects%rowtype;
  h public.hackathons%rowtype;
  res jsonb;
begin
  perform public.require_staff();
  select * into pr from public.projects where id = p_project;
  if not found or pr.x_post_url is null then raise exception 'This project has no X post.'; end if;
  select * into h from public.hackathons where id = pr.hackathon_id;
  res := public.x_post_check(pr.x_post_url, h.x_hashtag, h.x_handle);
  if res ->> 'status' <> 'unreachable' then
    update public.projects set x_verified = (res ->> 'status' = 'ok'), x_media = coalesce((res ->> 'media')::boolean, x_media), x_checked_at = now()
    where id = pr.id;
  end if;
  return res;
end;
$$;

-- ===================================================================
-- Functions that now carry the X post (copied from 009/012 and extended)
-- ===================================================================

create or replace function public.save_project(p_team uuid, p jsonb, p_submit boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
  h public.hackathons%rowtype;
  existing public.projects%rowtype;
  v_name text := btrim(coalesce(p ->> 'name', ''));
  v_tagline text := nullif(btrim(coalesce(p ->> 'tagline', '')), '');
  v_description text := nullif(btrim(coalesce(p ->> 'description', '')), '');
  v_repo text := nullif(btrim(coalesce(p ->> 'repo_url', '')), '');
  v_demo text := nullif(btrim(coalesce(p ->> 'demo_url', '')), '');
  v_video text := nullif(btrim(coalesce(p ->> 'video_url', '')), '');
  v_x text := public.x_post_normalize(p ->> 'x_post_url');
  v_check jsonb;
  v_verified boolean;
  v_media boolean;
  v_checked timestamptz;
  v_track uuid := nullif(p ->> 'track_id', '')::uuid;
  v_submit boolean;
  v_row public.projects%rowtype;
  missing text[] := '{}';
  members integer;
  url text;
begin
  select * into t from public.teams where id = p_team;
  if not found then raise exception 'Team not found.'; end if;
  if not exists (select 1 from public.team_members where team_id = t.id and user_id = auth.uid()) then
    raise exception 'Only team members can edit this project.';
  end if;
  select * into h from public.hackathons where id = t.hackathon_id;
  if not public.build_open(h.id) then raise exception 'Submissions are closed for this hackathon.'; end if;

  -- Fields the organizer switched off are not stored.
  if public.sub_field(h, 'tagline') = 'off' then v_tagline := null; end if;
  if public.sub_field(h, 'description') = 'off' then v_description := null; end if;
  if public.sub_field(h, 'repo') = 'off' then v_repo := null; end if;
  if public.sub_field(h, 'video') = 'off' then v_video := null; end if;
  if public.sub_field(h, 'demo') = 'off' then v_demo := null; end if;
  if public.sub_field(h, 'x_post') = 'off' then v_x := null; end if;

  select * into existing from public.projects where hackathon_id = h.id and team_id = t.id;
  v_submit := coalesce(p_submit, false) or coalesce(existing.status = 'submitted', false);

  if length(v_name) < 2 or length(v_name) > 60 then raise exception 'Project name must be 2 to 60 characters.'; end if;
  if length(coalesce(v_tagline, '')) > 120 then raise exception 'Tagline must be 120 characters or fewer.'; end if;
  if length(coalesce(v_description, '')) > 4000 then raise exception 'Description must be 4,000 characters or fewer.'; end if;
  foreach url in array array_remove(array[v_repo, v_demo, v_video], null) loop
    if url !~* '^https?://[^\s]+$' or length(url) > 500 then raise exception 'Links must start with http:// or https://'; end if;
  end loop;

  if nullif(btrim(coalesce(p ->> 'x_post_url', '')), '') is not null and public.sub_field(h, 'x_post') <> 'off' and v_x is null then
    raise exception 'Use the link to your post on X, like https://x.com/yourname/status/123…';
  end if;
  if v_x is not null and exists (select 1 from public.projects where hackathon_id = h.id and team_id <> t.id and x_post_url = v_x) then
    raise exception 'Another team already submitted that X post.';
  end if;

  if v_track is not null and not exists (select 1 from public.tracks where id = v_track and hackathon_id = h.id) then
    raise exception 'Pick a track from this hackathon.';
  end if;
  if v_track is null and (select count(*) from public.tracks where hackathon_id = h.id) = 1 then
    select id into v_track from public.tracks where hackathon_id = h.id;
  end if;

  if v_submit then
    if h.starts_at is not null and now() < h.starts_at then raise exception 'Submissions open at kickoff.'; end if;
    if public.sub_field(h, 'tagline') = 'required' and v_tagline is null then missing := array_append(missing, 'a one-liner'); end if;
    if public.sub_field(h, 'description') = 'required' and v_description is null then missing := array_append(missing, 'a description'); end if;
    if public.sub_field(h, 'repo') = 'required' and v_repo is null then missing := array_append(missing, 'a code repository link'); end if;
    if public.sub_field(h, 'video') = 'required' and v_video is null then missing := array_append(missing, 'a demo video link'); end if;
    if public.sub_field(h, 'demo') = 'required' and v_demo is null then missing := array_append(missing, 'a live link'); end if;
    if public.sub_field(h, 'x_post') = 'required' and v_x is null then missing := array_append(missing, 'the link to your demo post on X'); end if;
    if array_length(missing, 1) > 0 then raise exception 'To submit, add %.', array_to_string(missing, ', '); end if;
    if v_track is null and exists (select 1 from public.tracks where hackathon_id = h.id) then
      raise exception 'Pick a track to submit.';
    end if;
    select count(*) into members from public.team_members where team_id = t.id;
    if members < h.min_team_size then
      raise exception 'Teams need at least % members to submit. You have %.', h.min_team_size, members;
    end if;
  end if;

  -- Check the X post when submitting (again only if the link changed or it wasn't confirmed).
  v_verified := case when v_x is not distinct from existing.x_post_url then existing.x_verified end;
  v_media := case when v_x is not distinct from existing.x_post_url then existing.x_media end;
  v_checked := case when v_x is not distinct from existing.x_post_url then existing.x_checked_at end;
  if v_submit and v_x is not null and v_verified is not true then
    v_check := public.x_post_check(v_x, h.x_hashtag, h.x_handle);
    if v_check ->> 'status' = 'not_found' then
      raise exception 'We couldn''t open that X post. Check the link and make sure the post is public.';
    elsif v_check ->> 'status' = 'missing' then
      raise exception 'Your X post needs %. Edit or repost it, then submit again.', v_check ->> 'missing';
    end if;
    v_verified := case when v_check ->> 'status' = 'ok' then true end; -- null = X was unreachable, checked later
    v_media := (v_check ->> 'media')::boolean;
    v_checked := now();
  end if;

  insert into public.projects as pr (hackathon_id, team_id, track_id, name, tagline, description, repo_url, demo_url, video_url, x_post_url, x_verified, x_media, x_checked_at, status, submitted_at, updated_at)
  values (h.id, t.id, v_track, v_name, v_tagline, v_description, v_repo, v_demo, v_video, v_x, v_verified, v_media, v_checked,
          case when v_submit then 'submitted' else 'draft' end,
          case when v_submit then now() end, now())
  on conflict (hackathon_id, team_id) do update set
    track_id = excluded.track_id, name = excluded.name, tagline = excluded.tagline, description = excluded.description,
    repo_url = excluded.repo_url, demo_url = excluded.demo_url, video_url = excluded.video_url,
    x_post_url = excluded.x_post_url, x_verified = excluded.x_verified, x_media = excluded.x_media, x_checked_at = excluded.x_checked_at,
    status = excluded.status,
    submitted_at = case when excluded.status = 'submitted' then coalesce(pr.submitted_at, now()) end,
    updated_at = now()
  returning * into v_row;

  return to_jsonb(v_row);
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

create or replace function public.hackathon_showcase(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
begin
  select * into h from public.hackathons where slug = p_slug and status <> 'draft';
  if not found then return null; end if;
  return jsonb_build_object(
    'projects', case when now() > coalesce(h.submission_closes_at, h.ends_at, 'infinity'::timestamptz) then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pr.id, 'name', pr.name, 'tagline', pr.tagline, 'repo_url', pr.repo_url, 'demo_url', pr.demo_url,
        'video_url', pr.video_url, 'x_post_url', pr.x_post_url, 'team', t.name, 'track', tr.name
      ) order by pr.submitted_at)
      from public.projects pr join public.teams t on t.id = pr.team_id left join public.tracks tr on tr.id = pr.track_id
      where pr.hackathon_id = h.id and pr.status in ('submitted', 'under_review', 'winner')
    ), '[]'::jsonb) else '[]'::jsonb end,
    'winners', case when h.status in ('completed', 'archived') then coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', w.title, 'position', w.position, 'prize', w.prize, 'project', pr.name, 'tagline', pr.tagline,
        'team', t.name, 'demo_url', pr.demo_url, 'repo_url', pr.repo_url, 'video_url', pr.video_url, 'x_post_url', pr.x_post_url
      ) order by w.position nulls last, w.title)
      from public.winners w join public.projects pr on pr.id = w.project_id join public.teams t on t.id = pr.team_id
      where w.hackathon_id = h.id
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;

create or replace function public.judge_queue(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
begin
  select * into h from public.hackathons where slug = p_slug;
  if not found or not (public.is_judge(h.id) or public.is_staff()) then raise exception 'You are not a judge for this hackathon.'; end if;
  return jsonb_build_object(
    'hackathon', jsonb_build_object('id', h.id, 'slug', h.slug, 'name', h.name, 'status', h.status,
                                    'submission_closes_at', coalesce(h.submission_closes_at, h.ends_at)),
    'judging_open', public.is_judge(h.id) and h.status not in ('completed', 'archived')
                    and now() > coalesce(h.submission_closes_at, h.ends_at, 'infinity'::timestamptz),
    'rubrics', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'description', description, 'max', max_score) order by position) from public.rubrics where hackathon_id = h.id), '[]'::jsonb),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', pr.id, 'name', pr.name, 'tagline', pr.tagline, 'description', pr.description,
        'repo_url', pr.repo_url, 'demo_url', pr.demo_url, 'video_url', pr.video_url, 'x_post_url', pr.x_post_url, 'x_media', pr.x_media,
        'team', t.name, 'track', tr.name, 'submitted_at', pr.submitted_at,
        'own_team', exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id = auth.uid()),
        'scores', coalesce((select jsonb_object_agg(s.rubric_id::text, s.score) from public.scores s where s.project_id = pr.id and s.judge_id = auth.uid()), '{}'::jsonb),
        'feedback', (select s.feedback from public.scores s where s.project_id = pr.id and s.judge_id = auth.uid() limit 1)
      ) order by pr.submitted_at)
      from public.projects pr join public.teams t on t.id = pr.team_id left join public.tracks tr on tr.id = pr.track_id
      where pr.hackathon_id = h.id and pr.status in ('submitted', 'under_review', 'winner')
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_overview(p_hackathon uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  judge_count integer;
begin
  perform public.require_staff();
  select count(*) into judge_count from public.judges where hackathon_id = p_hackathon;
  return jsonb_build_object(
    'stats', jsonb_build_object(
      'registrations', (select count(*) from public.registrations where hackathon_id = p_hackathon and status <> 'cancelled'),
      'teams', (select count(*) from public.teams where hackathon_id = p_hackathon),
      'in_teams', (select count(*) from public.team_members where hackathon_id = p_hackathon),
      'looking', (select count(*) from public.registrations r where r.hackathon_id = p_hackathon and r.status <> 'cancelled'
                  and not exists (select 1 from public.team_members m where m.hackathon_id = p_hackathon and m.user_id = r.user_id)),
      'drafts', (select count(*) from public.projects where hackathon_id = p_hackathon and status = 'draft'),
      'submitted', (select count(*) from public.projects where hackathon_id = p_hackathon and status in ('submitted', 'under_review', 'winner')),
      'judges', judge_count
    ),
    'judges', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', j.user_id, 'name', p.display_name, 'email', p.email,
        'scored', (select count(distinct s.project_id) from public.scores s join public.projects pr on pr.id = s.project_id
                   where s.judge_id = j.user_id and pr.hackathon_id = p_hackathon)))
      from public.judges j left join public.profiles p on p.id = j.user_id
      where j.hackathon_id = p_hackathon
    ), '[]'::jsonb),
    -- Each judge's score is normalised to 0-100 using rubric weights, then averaged across judges.
    'leaderboard', coalesce((
      select jsonb_agg(row_to_json(x) order by x.score desc nulls last, x.name)
      from (
        select pr.id, pr.name, pr.tagline, t.name as team, tr.name as track, pr.status, pr.repo_url, pr.demo_url, pr.video_url, pr.x_post_url, pr.x_verified, pr.x_media,
               round(avg(js.pct)::numeric, 1) as score, count(js.judge_id) as judged
        from public.projects pr
        join public.teams t on t.id = pr.team_id
        left join public.tracks tr on tr.id = pr.track_id
        left join (
          select s.project_id, s.judge_id, 100 * sum(s.score * rb.weight) / nullif(sum(rb.max_score * rb.weight), 0) as pct
          from public.scores s join public.rubrics rb on rb.id = s.rubric_id
          group by s.project_id, s.judge_id
        ) js on js.project_id = pr.id
        where pr.hackathon_id = p_hackathon and pr.status in ('submitted', 'under_review', 'winner')
        group by pr.id, t.name, tr.name
      ) x
    ), '[]'::jsonb),
    'winners', coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'project_id', w.project_id, 'title', w.title, 'position', w.position, 'prize', w.prize, 'project', pr.name) order by w.position nulls last)
      from public.winners w join public.projects pr on pr.id = w.project_id where w.hackathon_id = p_hackathon
    ), '[]'::jsonb)
  );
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
  return v_id;
end;
$$;

create or replace function public.submission_summary(h public.hackathons)
returns text language plpgsql stable as $$
declare
  parts text[] := array['project name'];
  out text;
begin
  if public.sub_field(h, 'tagline') = 'required' then parts := array_append(parts, 'one-liner'); end if;
  if public.sub_field(h, 'description') = 'required' then parts := array_append(parts, 'short write-up'); end if;
  if public.sub_field(h, 'repo') = 'required' then parts := array_append(parts, 'code repo link'); end if;
  if public.sub_field(h, 'video') = 'required' then
    parts := array_append(parts, ('demo video' || coalesce(' (' || h.video_max_minutes || ' min max)', '')));
  end if;
  if public.sub_field(h, 'demo') = 'required' then parts := array_append(parts, 'live link'); end if;
  if public.sub_field(h, 'x_post') = 'required' then
    parts := array_append(parts, ('demo video posted on X with #' || h.x_hashtag || ' tagging @' || h.x_handle));
  end if;
  if array_length(parts, 1) = 1 then return 'Your project name.'; end if;
  out := array_to_string(parts[1:array_length(parts, 1) - 1], ', ') || ' and ' || parts[array_length(parts, 1)];
  return upper(left(out, 1)) || substr(out, 2) || '.';
end;
$$;

create or replace function public.submission_steps(h public.hackathons)
returns jsonb language plpgsql stable as $$
declare
  s jsonb := jsonb_build_array(jsonb_build_array(
    case when public.sub_field(h, 'tagline') = 'required' then 'Project name and one-liner' else 'Project name' end,
    'What it is, in one sentence.'));
begin
  if public.sub_field(h, 'description') = 'required' then s := s || jsonb_build_array(jsonb_build_array('Write-up', 'The problem, your solution and how you built it.')); end if;
  if public.sub_field(h, 'repo') = 'required' then s := s || jsonb_build_array(jsonb_build_array('Code repository link', 'GitHub, GitLab or similar.')); end if;
  if public.sub_field(h, 'video') = 'required' then s := s || jsonb_build_array(jsonb_build_array('Demo video',
    coalesce(h.video_max_minutes || ' minute' || case when h.video_max_minutes = 1 then '' else 's' end || ' or less. ', '') || 'A screen recording is fine.')); end if;
  if public.sub_field(h, 'demo') = 'required' then s := s || jsonb_build_array(jsonb_build_array('Live link', 'Where judges can try it.')); end if;
  if public.sub_field(h, 'x_post') = 'required' then s := s || jsonb_build_array(jsonb_build_array('Demo post on X',
    'Post your demo video on X with #' || h.x_hashtag || ' and tag @' || h.x_handle || '. Paste the post link in your workspace.')); end if;
  return s;
end;
$$;

-- ===================================================================
-- Site-wide console: home, people, newsletter, emails, staff
-- ===================================================================

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.admin_home()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return jsonb_build_object(
    'accounts', (select count(*) from public.profiles),
    'accounts_week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'onboarded', (select count(*) from public.profiles where onboarded_at is not null and username is not null),
    'participants', (select count(distinct user_id) from public.registrations where user_id is not null and status <> 'cancelled'),
    'registrations', (select count(*) from public.registrations where status <> 'cancelled'),
    'teams', (select count(*) from public.teams),
    'submitted', (select count(*) from public.projects where status in ('submitted', 'under_review', 'winner')),
    'subscribers', (select count(*) from public.newsletter_subscribers where unsubscribed_at is null),
    'emails', jsonb_build_object(
      'sent', (select count(*) from public.email_outbox where status = 'sent'),
      'pending', (select count(*) from public.email_outbox where status in ('pending', 'sending')),
      'failed', (select count(*) from public.email_outbox where status = 'failed')
    ),
    'recent', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select p.display_name as name, p.username, coalesce(p.email, u.email) as email, p.created_at
        from public.profiles p left join auth.users u on u.id = p.id
        order by p.created_at desc limit 8
      ) x
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'status', h.status, 'starts_at', h.starts_at, 'ends_at', h.ends_at, 'timezone', h.timezone,
        'registrations', (select count(*) from public.registrations r where r.hackathon_id = h.id and r.status <> 'cancelled'))
        order by h.starts_at nulls last)
      from public.hackathons h where h.status not in ('completed', 'archived')
    ), '[]'::jsonb)
  );
end;
$$;

-- Everyone with an account, with what they've joined.
create or replace function public.admin_people()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.display_name, 'username', p.username, 'email', coalesce(p.email, u.email), 'phone', p.phone,
      'craft', p.craft, 'level', p.level, 'skills', p.skills, 'role', p.role,
      'created_at', p.created_at, 'onboarded', p.onboarded_at is not null and p.username is not null,
      'confirmed', u.email_confirmed_at is not null, 'last_seen', u.last_sign_in_at,
      'events', coalesce((
        select jsonb_agg(h.name order by h.starts_at desc nulls last)
        from public.registrations r join public.hackathons h on h.id = r.hackathon_id
        where r.user_id = p.id and r.status <> 'cancelled'
      ), '[]'::jsonb),
      'submitted', (
        select count(*) from public.team_members m join public.projects pr on pr.team_id = m.team_id
        where m.user_id = p.id and pr.status in ('submitted', 'under_review', 'winner')
      )
    ) order by p.created_at desc)
    from public.profiles p left join auth.users u on u.id = p.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_subscribers()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object('email', email, 'name', name, 'created_at', created_at, 'unsubscribed', unsubscribed_at is not null)
      order by created_at desc)
    from public.newsletter_subscribers
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_emails(p_status text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(x order by x.created_at desc) from (
      select o.id, o.kind, o.to_email, o.subject, o.status, o.attempts, o.last_error, o.created_at, o.sent_at, h.name as hackathon
      from public.email_outbox o left join public.hackathons h on h.id = o.hackathon_id
      where p_status is null
         or (p_status = 'pending' and o.status in ('pending', 'sending'))
         or o.status = p_status
      order by o.created_at desc
      limit 300
    ) x
  ), '[]'::jsonb);
end;
$$;

-- Send a failed email again on the next dispatch run.
create or replace function public.admin_email_retry(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_staff();
  update public.email_outbox set status = 'pending', attempts = 0, last_error = null, request_id = null, dispatched_at = null
  where id = p_id and status = 'failed';
  if not found then raise exception 'Only failed emails can be retried.'; end if;
end;
$$;

create or replace function public.admin_staff()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return jsonb_build_object(
    'can_manage', public.is_admin(),
    'me', auth.uid(),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'username', p.username,
        'email', coalesce(p.email, u.email), 'role', p.role, 'last_seen', u.last_sign_in_at) order by p.role, p.display_name)
      from public.profiles p left join auth.users u on u.id = p.id
      where p.role in ('organizer', 'admin')
    ), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object('email', email, 'role', role, 'created_at', created_at) order by created_at desc)
      from public.staff_invites where used_at is null
    ), '[]'::jsonb)
  );
end;
$$;

-- Admins give or take console access by email. If the account doesn't exist yet,
-- the role is applied when they sign up and confirm that email.
create or replace function public.admin_set_staff(p_email text, p_role text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_user uuid;
begin
  if not public.is_admin() then raise exception 'Only admins can change staff.'; end if;
  if p_role not in ('organizer', 'admin', 'participant') then raise exception 'Pick a role.'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email.'; end if;

  select id into v_user from auth.users where lower(email) = v_email;
  if v_user is null then
    if p_role = 'participant' then
      delete from public.staff_invites where email = v_email;
      return 'removed';
    end if;
    insert into public.staff_invites (email, role) values (v_email, p_role)
    on conflict (email) do update set role = excluded.role, used_at = null, created_at = now();
    return 'invited';
  end if;

  if v_user = auth.uid() and p_role <> 'admin' then raise exception 'You can''t remove your own admin access.'; end if;
  update public.profiles set role = p_role, updated_at = now() where id = v_user;
  delete from public.staff_invites where email = v_email;
  return 'updated';
end;
$$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'public.is_admin()', 'public.admin_home()', 'public.admin_people()', 'public.admin_subscribers()',
    'public.admin_emails(text)', 'public.admin_email_retry(bigint)', 'public.admin_staff()',
    'public.admin_set_staff(text, text)', 'public.admin_recheck_x(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
