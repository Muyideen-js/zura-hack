-- Host hackathons from the organizer console: team sizes, submission
-- requirements, rules, FAQ, prize pool and judging criteria are now per event.

-- ===================================================================
-- Event settings
-- ===================================================================

alter table public.hackathons
  add column if not exists min_team_size integer not null default 1,
  add column if not exists max_team_size integer not null default 4,
  add column if not exists submission_fields jsonb not null default
    '{"tagline":"required","description":"required","repo":"required","video":"required","demo":"optional"}'::jsonb,
  add column if not exists video_max_minutes integer default 2,
  add column if not exists submission_note text,
  add column if not exists prize_pool text,
  add column if not exists faqs jsonb not null default '[]'::jsonb;

alter table public.hackathons drop constraint if exists hackathons_team_size_check;
alter table public.hackathons add constraint hackathons_team_size_check
  check (min_team_size between 1 and 10 and max_team_size between 1 and 10 and min_team_size <= max_team_size);
alter table public.hackathons drop constraint if exists hackathons_video_minutes_check;
alter table public.hackathons add constraint hackathons_video_minutes_check
  check (video_max_minutes is null or video_max_minutes between 1 and 30);

-- Judging criteria are public for visible events, so teams know how they're scored.
grant select on public.rubrics to anon, authenticated;
drop policy if exists "Anyone can view criteria for visible hackathons" on public.rubrics;
create policy "Anyone can view criteria for visible hackathons" on public.rubrics for select
  using (exists (select 1 from public.hackathons h where h.id = rubrics.hackathon_id and h.status <> 'draft'));

-- Housekeeping: the API roles never need these table privileges.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Field setting: 'required', 'optional' or 'off'. Name is always required.
create or replace function public.sub_field(h public.hackathons, k text)
returns text language sql stable as $$
  select coalesce(nullif(h.submission_fields ->> k, ''), case when k = 'demo' then 'optional' else 'required' end);
$$;

-- "name, one-liner, code repo and demo video (2 min max)" for emails.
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
  if array_length(parts, 1) = 1 then return 'Your project name.'; end if;
  out := array_to_string(parts[1:array_length(parts, 1) - 1], ', ') || ' and ' || parts[array_length(parts, 1)];
  return upper(left(out, 1)) || substr(out, 2) || '.';
end;
$$;

create or replace function public.team_size_label(h public.hackathons)
returns text language sql stable as $$
  select case
    when h.min_team_size = h.max_team_size then h.max_team_size || case when h.max_team_size = 1 then ' builder (solo)' else ' builders per team' end
    when h.min_team_size = 1 then 'Solo or teams of up to ' || h.max_team_size
    else h.min_team_size || ' to ' || h.max_team_size || ' builders per team'
  end;
$$;

-- ===================================================================
-- Teams and submissions follow the event's settings
-- ===================================================================

create or replace function public._add_member(p_team uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
  cap integer;
begin
  select * into t from public.teams where id = p_team for update;
  if not found then raise exception 'Team not found.'; end if;
  if not public.is_registered(t.hackathon_id) then raise exception 'Register for this hackathon first.'; end if;
  if not public.build_open(t.hackathon_id) then raise exception 'Team changes are closed for this hackathon.'; end if;
  if exists (select 1 from public.team_members where hackathon_id = t.hackathon_id and user_id = auth.uid()) then
    raise exception 'You are already in a team for this hackathon. Leave it first.';
  end if;
  select max_team_size into cap from public.hackathons where id = t.hackathon_id;
  if (select count(*) from public.team_members where team_id = t.id) >= cap then
    raise exception 'This team is full (% members).', cap;
  end if;
  insert into public.team_members (team_id, user_id, hackathon_id, is_lead) values (t.id, auth.uid(), t.hackathon_id, false);
  return t.id;
end;
$$;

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

  select * into existing from public.projects where hackathon_id = h.id and team_id = t.id;
  v_submit := coalesce(p_submit, false) or coalesce(existing.status = 'submitted', false);

  if length(v_name) < 2 or length(v_name) > 60 then raise exception 'Project name must be 2 to 60 characters.'; end if;
  if length(coalesce(v_tagline, '')) > 120 then raise exception 'Tagline must be 120 characters or fewer.'; end if;
  if length(coalesce(v_description, '')) > 4000 then raise exception 'Description must be 4,000 characters or fewer.'; end if;
  foreach url in array array_remove(array[v_repo, v_demo, v_video], null) loop
    if url !~* '^https?://[^\s]+$' or length(url) > 500 then raise exception 'Links must start with http:// or https://'; end if;
  end loop;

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
    if array_length(missing, 1) > 0 then raise exception 'To submit, add %.', array_to_string(missing, ', '); end if;
    if v_track is null and exists (select 1 from public.tracks where hackathon_id = h.id) then
      raise exception 'Pick a track to submit.';
    end if;
    select count(*) into members from public.team_members where team_id = t.id;
    if members < h.min_team_size then
      raise exception 'Teams need at least % members to submit. You have %.', h.min_team_size, members;
    end if;
  end if;

  insert into public.projects as pr (hackathon_id, team_id, track_id, name, tagline, description, repo_url, demo_url, video_url, status, submitted_at, updated_at)
  values (h.id, t.id, v_track, v_name, v_tagline, v_description, v_repo, v_demo, v_video,
          case when v_submit then 'submitted' else 'draft' end,
          case when v_submit then now() end, now())
  on conflict (hackathon_id, team_id) do update set
    track_id = excluded.track_id, name = excluded.name, tagline = excluded.tagline, description = excluded.description,
    repo_url = excluded.repo_url, demo_url = excluded.demo_url, video_url = excluded.video_url,
    status = excluded.status,
    submitted_at = case when excluded.status = 'submitted' then coalesce(pr.submitted_at, now()) end,
    updated_at = now()
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

-- Workspace gets the event's team and submission settings.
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
        'repo', public.sub_field(h, 'repo'), 'video', public.sub_field(h, 'video'), 'demo', public.sub_field(h, 'demo')
      ),
      'video_max_minutes', h.video_max_minutes,
      'submission_note', h.submission_note,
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

-- ===================================================================
-- Organizer console
-- ===================================================================

create or replace function public.admin_hackathons()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(to_jsonb(h) || jsonb_build_object(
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

  foreach k in array array['tagline', 'description', 'repo', 'video', 'demo'] loop
    v_fields := v_fields || jsonb_build_object(k, case when p -> 'submission_fields' ->> k in ('required', 'optional', 'off')
      then p -> 'submission_fields' ->> k else case when k = 'demo' then 'optional' else 'required' end end);
  end loop;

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

-- Start the next edition from an existing one: same setup, no dates, saved as a draft.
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
    min_team_size, max_team_size, submission_fields, video_max_minutes, submission_note, prize_pool, faqs)
  values (v_slug, src.name || ' (copy)', src.summary, src.description, 'draft', src.format, src.timezone, src.venue_name, src.venue_address, src.rules,
    src.min_team_size, src.max_team_size, src.submission_fields, src.video_max_minutes, src.submission_note, src.prize_pool, src.faqs)
  returning id into v_id;
  insert into public.tracks (hackathon_id, slug, name, description, prize, position)
  select v_id, slug, name, description, prize, position from public.tracks where hackathon_id = p_id;
  delete from public.rubrics where hackathon_id = v_id; -- replace the seeded defaults
  insert into public.rubrics (hackathon_id, name, description, weight, position, max_score)
  select v_id, name, description, weight, position, max_score from public.rubrics where hackathon_id = p_id;
  return v_id;
end;
$$;

-- Only drafts nobody has joined can be deleted.
create or replace function public.admin_delete_hackathon(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
begin
  perform public.require_staff();
  select * into h from public.hackathons where id = p_id;
  if not found then raise exception 'Hackathon not found.'; end if;
  if h.status <> 'draft' then raise exception 'Only drafts can be deleted. Archive a published hackathon instead.'; end if;
  if exists (select 1 from public.registrations where hackathon_id = p_id) then raise exception 'People have registered for this hackathon, so it cannot be deleted.'; end if;
  delete from public.judges where hackathon_id = p_id;
  delete from public.rubrics where hackathon_id = p_id;
  delete from public.tracks where hackathon_id = p_id;
  delete from public.hackathons where id = p_id;
end;
$$;

revoke all on function public.admin_duplicate_hackathon(uuid) from public, anon;
revoke all on function public.admin_delete_hackathon(uuid) from public, anon;
grant execute on function public.admin_duplicate_hackathon(uuid) to authenticated;
grant execute on function public.admin_delete_hackathon(uuid) to authenticated;

-- Checklist rows for the deadline reminder email.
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
  return s;
end;
$$;

-- ===================================================================
-- Emails use each event's team and submission settings
-- ===================================================================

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
        'reason', 'You are getting this email because you registered for ' || h.name || '.'
      ));
    end loop;
  end loop;
end;
$$;

revoke all on function public.sub_field(public.hackathons, text) from public, anon, authenticated;
revoke all on function public.submission_summary(public.hackathons) from public, anon, authenticated;
revoke all on function public.submission_steps(public.hackathons) from public, anon, authenticated;
revoke all on function public.team_size_label(public.hackathons) from public, anon, authenticated;
revoke all on function public.email_on_registration() from public, anon, authenticated;
revoke all on function public.email_queue_reminders() from public, anon, authenticated;

-- Open teams hide once they reach the event's team size.
create or replace function public.open_teams(p_hackathon uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  cap integer;
begin
  if not public.is_registered(p_hackathon) then return '[]'::jsonb; end if;
  select max_team_size into cap from public.hackathons where id = p_hackathon;
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.members, x.name)
    from (
      select t.id, t.name, count(m.user_id) as members,
             array_remove(array_agg(distinct p.craft), null) as crafts
      from public.teams t
      join public.team_members m on m.team_id = t.id
      left join public.profiles p on p.id = m.user_id
      where t.hackathon_id = p_hackathon and t.is_open
      group by t.id
      having count(m.user_id) < cap
    ) x
  ), '[]'::jsonb);
end;
$$;
