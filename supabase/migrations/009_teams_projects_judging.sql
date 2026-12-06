-- Teams, project submissions, judging, results and organizer tools.
-- All writes go through SECURITY DEFINER functions that enforce the rules;
-- participants have no direct write access to these tables.

-- ===================================================================
-- Schema changes
-- ===================================================================

alter table public.teams add column if not exists is_open boolean not null default false;
create unique index if not exists teams_hackathon_name_unique on public.teams (hackathon_id, lower(name));

-- One team per person per hackathon, enforced by the database.
alter table public.team_members add column if not exists hackathon_id uuid references public.hackathons(id) on delete cascade;
update public.team_members tm set hackathon_id = t.hackathon_id from public.teams t where t.id = tm.team_id and tm.hackathon_id is null;
alter table public.team_members alter column hackathon_id set not null;
create unique index if not exists team_members_one_team_per_hackathon on public.team_members (hackathon_id, user_id);

-- Judges may cover every track (track_id null) or a single track.
alter table public.judges drop constraint if exists judges_pkey;
alter table public.judges alter column track_id drop not null;
create unique index if not exists judges_unique on public.judges (hackathon_id, user_id, coalesce(track_id, '00000000-0000-0000-0000-000000000000'::uuid));

alter table public.rubrics add column if not exists max_score integer not null default 10 check (max_score > 0);

-- Default judging criteria for every hackathon (matches the public judging page).
create or replace function public.seed_default_rubrics(p_hackathon uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.rubrics (hackathon_id, name, description, weight, position, max_score)
  select p_hackathon, r.name, r.description, 1, r.position, 10
  from (values
    ('Impact', 'Does it matter? It solves a real problem for real people.', 1),
    ('Execution', 'Does it work? A working demo beats a perfect deck.', 2),
    ('Design', 'Is it easy and pleasant to use?', 3),
    ('Pitch', 'Can they explain the problem, the solution and what''s next?', 4)
  ) as r(name, description, position)
  where not exists (select 1 from public.rubrics x where x.hackathon_id = p_hackathon);
$$;

create or replace function public.on_hackathon_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.seed_default_rubrics(new.id);
  return new;
end;
$$;

drop trigger if exists hackathon_default_rubrics on public.hackathons;
create trigger hackathon_default_rubrics after insert on public.hackathons
  for each row execute procedure public.on_hackathon_created();

select public.seed_default_rubrics(id) from public.hackathons;

-- Registration is date-driven; status only hides drafts and finished events.
drop policy if exists "Participants can register during the registration window" on public.registrations;
create policy "Participants can register during the registration window"
  on public.registrations for insert to authenticated with check (
    user_id = auth.uid()
    and lower(email) = lower(auth.jwt() ->> 'email')
    and exists (
      select 1 from public.hackathons h
      where h.id = hackathon_id
        and h.status in ('published', 'registration_open', 'live')
        and (h.registration_opens_at is null or h.registration_opens_at <= now())
        and (h.registration_closes_at is null or h.registration_closes_at >= now())
    )
  );

-- ===================================================================
-- Helpers
-- ===================================================================

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('organizer', 'admin'));
$$;

create or replace function public.is_registered(p_hackathon uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.registrations
    where hackathon_id = p_hackathon and user_id = auth.uid() and status <> 'cancelled'
  );
$$;

create or replace function public.is_judge(p_hackathon uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.judges where hackathon_id = p_hackathon and user_id = auth.uid());
$$;

-- Teams and projects can change until the submission deadline.
create or replace function public.build_open(p_hackathon uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.hackathons h
    where h.id = p_hackathon
      and h.status not in ('draft', 'judging', 'completed', 'archived')
      and now() <= coalesce(h.submission_closes_at, h.ends_at, 'infinity'::timestamptz)
  );
$$;

create or replace function public.new_invite_code()
returns text language sql volatile as $$
  select substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
$$;

create or replace function public.hackathon_id_for(p_slug text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.hackathons where slug = p_slug;
$$;

-- ===================================================================
-- Teams
-- ===================================================================

create or replace function public.create_team(p_hackathon uuid, p_name text, p_open boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_team uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not public.is_registered(p_hackathon) then raise exception 'Register for this hackathon first.'; end if;
  if not public.build_open(p_hackathon) then raise exception 'Team changes are closed for this hackathon.'; end if;
  if exists (select 1 from public.team_members where hackathon_id = p_hackathon and user_id = auth.uid()) then
    raise exception 'You are already in a team for this hackathon.';
  end if;
  if length(v_name) < 2 or length(v_name) > 40 then raise exception 'Team name must be 2 to 40 characters.'; end if;

  begin
    insert into public.teams (hackathon_id, name, created_by, is_open, invite_code)
    values (p_hackathon, v_name, auth.uid(), coalesce(p_open, false), public.new_invite_code())
    returning id into v_team;
  exception when unique_violation then
    raise exception 'That team name is taken. Try another.';
  end;

  insert into public.team_members (team_id, user_id, hackathon_id, is_lead) values (v_team, auth.uid(), p_hackathon, true);
  return v_team;
end;
$$;

create or replace function public._add_member(p_team uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
begin
  select * into t from public.teams where id = p_team for update;
  if not found then raise exception 'Team not found.'; end if;
  if not public.is_registered(t.hackathon_id) then raise exception 'Register for this hackathon first.'; end if;
  if not public.build_open(t.hackathon_id) then raise exception 'Team changes are closed for this hackathon.'; end if;
  if exists (select 1 from public.team_members where hackathon_id = t.hackathon_id and user_id = auth.uid()) then
    raise exception 'You are already in a team for this hackathon. Leave it first.';
  end if;
  if (select count(*) from public.team_members where team_id = t.id) >= 4 then raise exception 'This team is full (4 members).'; end if;
  insert into public.team_members (team_id, user_id, hackathon_id, is_lead) values (t.id, auth.uid(), t.hackathon_id, false);
  return t.id;
end;
$$;

create or replace function public.join_team(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select id into v_team from public.teams where invite_code = lower(btrim(coalesce(p_code, '')));
  if v_team is null then raise exception 'No team found for that invite code.'; end if;
  return public._add_member(v_team);
end;
$$;

create or replace function public.join_open_team(p_team uuid)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from public.teams where id = p_team and is_open) then
    raise exception 'This team is not accepting members. Ask them for an invite code.';
  end if;
  return public._add_member(p_team);
end;
$$;

create or replace function public.leave_team(p_team uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
  was_lead boolean;
begin
  select * into t from public.teams where id = p_team for update;
  if not found then raise exception 'Team not found.'; end if;
  if not public.build_open(t.hackathon_id) then raise exception 'Teams are locked after the submission deadline.'; end if;
  delete from public.team_members where team_id = t.id and user_id = auth.uid() returning is_lead into was_lead;
  if was_lead is null then raise exception 'You are not in this team.'; end if;

  if not exists (select 1 from public.team_members where team_id = t.id) then
    delete from public.teams where id = t.id;
  elsif was_lead then
    update public.team_members set is_lead = true
    where team_id = t.id and user_id = (select user_id from public.team_members where team_id = t.id order by joined_at limit 1);
  end if;
end;
$$;

create or replace function public.remove_member(p_team uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
begin
  select * into t from public.teams where id = p_team for update;
  if not found then raise exception 'Team not found.'; end if;
  if not exists (select 1 from public.team_members where team_id = t.id and user_id = auth.uid() and is_lead) then
    raise exception 'Only the team lead can remove members.';
  end if;
  if p_user = auth.uid() then raise exception 'Use Leave team to remove yourself.'; end if;
  if not public.build_open(t.hackathon_id) then raise exception 'Teams are locked after the submission deadline.'; end if;
  delete from public.team_members where team_id = t.id and user_id = p_user;
end;
$$;

create or replace function public.update_team(p_team uuid, p_name text, p_open boolean, p_new_code boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.teams%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
begin
  select * into t from public.teams where id = p_team for update;
  if not found then raise exception 'Team not found.'; end if;
  if not exists (select 1 from public.team_members where team_id = t.id and user_id = auth.uid() and is_lead) then
    raise exception 'Only the team lead can change team settings.';
  end if;
  if not public.build_open(t.hackathon_id) then raise exception 'Teams are locked after the submission deadline.'; end if;
  if length(v_name) < 2 or length(v_name) > 40 then raise exception 'Team name must be 2 to 40 characters.'; end if;
  begin
    update public.teams
    set name = v_name,
        is_open = coalesce(p_open, is_open),
        invite_code = case when p_new_code then public.new_invite_code() else invite_code end
    where id = t.id;
  exception when unique_violation then
    raise exception 'That team name is taken. Try another.';
  end;
end;
$$;

create or replace function public.open_teams(p_hackathon uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_registered(p_hackathon) then return '[]'::jsonb; end if;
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
      having count(m.user_id) < 4
    ) x
  ), '[]'::jsonb);
end;
$$;

-- ===================================================================
-- Projects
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
  v_track uuid := nullif(p ->> 'track_id', '')::uuid;
  v_submit boolean;
  v_row public.projects%rowtype;
  url text;
begin
  select * into t from public.teams where id = p_team;
  if not found then raise exception 'Team not found.'; end if;
  if not exists (select 1 from public.team_members where team_id = t.id and user_id = auth.uid()) then
    raise exception 'Only team members can edit this project.';
  end if;
  select * into h from public.hackathons where id = t.hackathon_id;
  if not public.build_open(h.id) then raise exception 'Submissions are closed for this hackathon.'; end if;

  select * into existing from public.projects where hackathon_id = h.id and team_id = t.id;
  -- Once submitted, every save is a resubmission and must stay complete.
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
    if v_tagline is null or v_description is null or v_repo is null or v_video is null then
      raise exception 'To submit, add a tagline, description, code repository link and demo video link.';
    end if;
    if v_track is null and exists (select 1 from public.tracks where hackathon_id = h.id) then
      raise exception 'Pick a track to submit.';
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

-- ===================================================================
-- Participant views
-- ===================================================================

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
            'name', coalesce(p.display_name, r.name, 'Builder'), 'craft', p.craft, 'level', p.level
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

create or replace function public.my_dashboard()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  return jsonb_build_object(
    'is_staff', public.is_staff(),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', h.slug, 'name', h.name, 'status', h.status, 'starts_at', h.starts_at, 'ends_at', h.ends_at,
        'submission_closes_at', coalesce(h.submission_closes_at, h.ends_at),
        'team_name', t.name,
        'members', (select count(*) from public.team_members x where x.team_id = t.id),
        'project_status', pr.status
      ) order by h.starts_at desc nulls last)
      from public.registrations r
      join public.hackathons h on h.id = r.hackathon_id
      left join public.team_members m on m.hackathon_id = h.id and m.user_id = auth.uid()
      left join public.teams t on t.id = m.team_id
      left join public.projects pr on pr.team_id = t.id
      where r.user_id = auth.uid() and r.status <> 'cancelled'
    ), '[]'::jsonb),
    'judging', coalesce((
      select jsonb_agg(distinct jsonb_build_object('slug', h.slug, 'name', h.name))
      from public.judges j join public.hackathons h on h.id = j.hackathon_id
      where j.user_id = auth.uid()
    ), '[]'::jsonb)
  );
end;
$$;

-- Public showcase: submitted projects after the deadline, winners once results are published.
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
        'video_url', pr.video_url, 'team', t.name, 'track', tr.name
      ) order by pr.submitted_at)
      from public.projects pr join public.teams t on t.id = pr.team_id left join public.tracks tr on tr.id = pr.track_id
      where pr.hackathon_id = h.id and pr.status in ('submitted', 'under_review', 'winner')
    ), '[]'::jsonb) else '[]'::jsonb end,
    'winners', case when h.status in ('completed', 'archived') then coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', w.title, 'position', w.position, 'prize', w.prize, 'project', pr.name, 'tagline', pr.tagline,
        'team', t.name, 'demo_url', pr.demo_url, 'repo_url', pr.repo_url, 'video_url', pr.video_url
      ) order by w.position nulls last, w.title)
      from public.winners w join public.projects pr on pr.id = w.project_id join public.teams t on t.id = pr.team_id
      where w.hackathon_id = h.id
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;

-- ===================================================================
-- Judging
-- ===================================================================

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
        'repo_url', pr.repo_url, 'demo_url', pr.demo_url, 'video_url', pr.video_url,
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

create or replace function public.score_project(p_project uuid, p_scores jsonb, p_feedback text)
returns void language plpgsql security definer set search_path = public as $$
declare
  pr public.projects%rowtype;
  h public.hackathons%rowtype;
  r record;
  v numeric;
begin
  select * into pr from public.projects where id = p_project;
  if not found or pr.status not in ('submitted', 'under_review', 'winner') then raise exception 'Project not found.'; end if;
  select * into h from public.hackathons where id = pr.hackathon_id;
  if not public.is_judge(h.id) then raise exception 'You are not a judge for this hackathon.'; end if;
  if h.status in ('completed', 'archived') then raise exception 'Results are published. Scoring is closed.'; end if;
  if now() <= coalesce(h.submission_closes_at, h.ends_at, 'infinity'::timestamptz) then raise exception 'Judging opens after the submission deadline.'; end if;
  if exists (select 1 from public.team_members where team_id = pr.team_id and user_id = auth.uid()) then
    raise exception 'You cannot score your own team''s project.';
  end if;
  if length(coalesce(p_feedback, '')) > 2000 then raise exception 'Feedback must be 2,000 characters or fewer.'; end if;

  for r in select id, name, max_score from public.rubrics where hackathon_id = h.id loop
    if not (p_scores ? r.id::text) or jsonb_typeof(p_scores -> r.id::text) <> 'number' then
      raise exception 'Score every criterion before saving (missing %).', r.name;
    end if;
    v := (p_scores ->> r.id::text)::numeric;
    if v < 0 or v > r.max_score then raise exception '% must be between 0 and %.', r.name, r.max_score; end if;
    insert into public.scores (project_id, rubric_id, judge_id, score, feedback, submitted_at)
    values (pr.id, r.id, auth.uid(), v, nullif(btrim(coalesce(p_feedback, '')), ''), now())
    on conflict (project_id, rubric_id, judge_id) do update set score = excluded.score, feedback = excluded.feedback, submitted_at = now();
  end loop;
end;
$$;

-- ===================================================================
-- Organizer console
-- ===================================================================

create or replace function public.require_staff()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Organizer access only.'; end if;
end;
$$;

create or replace function public.admin_hackathons()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(to_jsonb(h) || jsonb_build_object(
      'tracks', coalesce((select jsonb_agg(to_jsonb(t) order by t.position) from public.tracks t where t.hackathon_id = h.id), '[]'::jsonb)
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
  tr jsonb;
  keep uuid[] := '{}';
  v_track uuid;
  i integer := 0;
begin
  perform public.require_staff();
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Slug can only use lowercase letters, numbers and dashes.'; end if;
  if length(btrim(coalesce(p ->> 'name', ''))) < 3 then raise exception 'Add a hackathon name.'; end if;
  if coalesce(p ->> 'format', '') not in ('in_person', 'online', 'both') then raise exception 'Pick a format.'; end if;
  if coalesce(p ->> 'status', '') not in ('draft', 'published', 'registration_open', 'live', 'judging', 'completed', 'archived') then raise exception 'Pick a status.'; end if;

  begin
    if v_id is null then
      insert into public.hackathons (slug, name, summary, description, status, format, timezone, venue_name, venue_address,
        starts_at, ends_at, registration_opens_at, registration_closes_at, submission_opens_at, submission_closes_at)
      values (v_slug, btrim(p ->> 'name'), nullif(p ->> 'summary', ''), nullif(p ->> 'description', ''), p ->> 'status', p ->> 'format',
        coalesce(nullif(p ->> 'timezone', ''), 'Africa/Lagos'), nullif(p ->> 'venue_name', ''), nullif(p ->> 'venue_address', ''),
        nullif(p ->> 'starts_at', '')::timestamptz, nullif(p ->> 'ends_at', '')::timestamptz,
        nullif(p ->> 'registration_opens_at', '')::timestamptz, nullif(p ->> 'registration_closes_at', '')::timestamptz,
        nullif(p ->> 'starts_at', '')::timestamptz, nullif(p ->> 'submission_closes_at', '')::timestamptz)
      returning id into v_id;
    else
      update public.hackathons set slug = v_slug, name = btrim(p ->> 'name'), summary = nullif(p ->> 'summary', ''),
        description = nullif(p ->> 'description', ''), status = p ->> 'status', format = p ->> 'format',
        timezone = coalesce(nullif(p ->> 'timezone', ''), 'Africa/Lagos'),
        venue_name = nullif(p ->> 'venue_name', ''), venue_address = nullif(p ->> 'venue_address', ''),
        starts_at = nullif(p ->> 'starts_at', '')::timestamptz, ends_at = nullif(p ->> 'ends_at', '')::timestamptz,
        registration_opens_at = nullif(p ->> 'registration_opens_at', '')::timestamptz,
        registration_closes_at = nullif(p ->> 'registration_closes_at', '')::timestamptz,
        submission_opens_at = nullif(p ->> 'starts_at', '')::timestamptz,
        submission_closes_at = nullif(p ->> 'submission_closes_at', '')::timestamptz,
        updated_at = now()
      where id = v_id;
      if not found then raise exception 'Hackathon not found.'; end if;
    end if;
  exception when unique_violation then
    raise exception 'Another hackathon already uses that slug.';
  end;

  for tr in select * from jsonb_array_elements(coalesce(p -> 'tracks', '[]'::jsonb)) loop
    i := i + 1;
    if length(btrim(coalesce(tr ->> 'name', ''))) = 0 then continue; end if;
    v_track := nullif(tr ->> 'id', '')::uuid;
    if v_track is not null and exists (select 1 from public.tracks where id = v_track and hackathon_id = v_id) then
      update public.tracks set name = btrim(tr ->> 'name'), description = nullif(tr ->> 'description', ''), prize = nullif(tr ->> 'prize', ''), position = i
      where id = v_track;
    else
      insert into public.tracks (hackathon_id, slug, name, description, prize, position)
      values (v_id, trim(both '-' from regexp_replace(lower(btrim(tr ->> 'name')), '[^a-z0-9]+', '-', 'g')) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4),
              btrim(tr ->> 'name'), nullif(tr ->> 'description', ''), nullif(tr ->> 'prize', ''), i)
      returning id into v_track;
    end if;
    keep := keep || v_track;
  end loop;
  delete from public.tracks where hackathon_id = v_id and not (id = any (keep));

  return v_id;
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
        select pr.id, pr.name, pr.tagline, t.name as team, tr.name as track, pr.status, pr.repo_url, pr.demo_url, pr.video_url,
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

create or replace function public.admin_registrations(p_hackathon uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', r.name, 'email', r.email, 'phone', r.phone, 'format', r.format, 'role', r.role, 'level', r.level,
      'skills', r.skills, 'team_preference', r.team_preference, 'idea', r.idea, 'status', r.status,
      'created_at', r.created_at, 'team', t.name
    ) order by r.created_at)
    from public.registrations r
    left join public.team_members m on m.hackathon_id = r.hackathon_id and m.user_id = r.user_id
    left join public.teams t on t.id = m.team_id
    where r.hackathon_id = p_hackathon
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_add_judge(p_hackathon uuid, p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
begin
  perform public.require_staff();
  select id into v_user from auth.users where lower(email) = lower(btrim(coalesce(p_email, '')));
  if v_user is null then raise exception 'No account uses that email. Ask them to sign up first.'; end if;
  if exists (select 1 from public.judges where hackathon_id = p_hackathon and user_id = v_user) then
    raise exception 'They are already a judge for this hackathon.';
  end if;
  insert into public.judges (hackathon_id, user_id, track_id) values (p_hackathon, v_user, null);
  update public.profiles set role = 'judge' where id = v_user and role = 'participant';
end;
$$;

create or replace function public.admin_remove_judge(p_hackathon uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_staff();
  delete from public.judges where hackathon_id = p_hackathon and user_id = p_user;
  update public.profiles set role = 'participant'
  where id = p_user and role = 'judge' and not exists (select 1 from public.judges where user_id = p_user);
end;
$$;

create or replace function public.admin_set_status(p_hackathon uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_staff();
  if p_status not in ('draft', 'published', 'registration_open', 'live', 'judging', 'completed', 'archived') then raise exception 'Unknown status.'; end if;
  update public.hackathons set status = p_status, updated_at = now() where id = p_hackathon;
  if p_status in ('completed', 'archived') then
    update public.winners set announced_at = coalesce(announced_at, now()) where hackathon_id = p_hackathon;
  end if;
end;
$$;

create or replace function public.admin_set_winner(p_project uuid, p_title text, p_position integer, p_prize text)
returns void language plpgsql security definer set search_path = public as $$
declare
  pr public.projects%rowtype;
begin
  perform public.require_staff();
  select * into pr from public.projects where id = p_project and status in ('submitted', 'under_review', 'winner');
  if not found then raise exception 'Only submitted projects can win.'; end if;
  if length(btrim(coalesce(p_title, ''))) = 0 then raise exception 'Add an award title, like "Overall winner".'; end if;
  insert into public.winners (hackathon_id, project_id, track_id, title, position, prize)
  values (pr.hackathon_id, pr.id, pr.track_id, btrim(p_title), p_position, nullif(btrim(coalesce(p_prize, '')), ''))
  on conflict (hackathon_id, project_id, title) do update set position = excluded.position, prize = excluded.prize;
  update public.projects set status = 'winner' where id = pr.id;
end;
$$;

create or replace function public.admin_remove_winner(p_winner uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_project uuid;
begin
  perform public.require_staff();
  delete from public.winners where id = p_winner returning project_id into v_project;
  update public.projects set status = 'submitted'
  where id = v_project and not exists (select 1 from public.winners where project_id = v_project);
end;
$$;

-- ===================================================================
-- Access
-- ===================================================================

-- Writes to these tables only happen through the functions above.
revoke insert, update, delete on public.teams, public.team_members, public.projects, public.judges,
  public.rubrics, public.scores, public.winners from anon, authenticated;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'is_staff()', 'is_registered(uuid)', 'is_judge(uuid)', 'build_open(uuid)', 'hackathon_id_for(text)',
    'create_team(uuid, text, boolean)', 'join_team(text)', 'join_open_team(uuid)', 'leave_team(uuid)',
    'remove_member(uuid, uuid)', 'update_team(uuid, text, boolean, boolean)', 'open_teams(uuid)',
    'save_project(uuid, jsonb, boolean)', 'my_workspace(text)', 'my_dashboard()',
    'judge_queue(text)', 'score_project(uuid, jsonb, text)',
    'admin_hackathons()', 'admin_save_hackathon(jsonb)', 'admin_overview(uuid)', 'admin_registrations(uuid)',
    'admin_add_judge(uuid, text)', 'admin_remove_judge(uuid, uuid)', 'admin_set_status(uuid, text)',
    'admin_set_winner(uuid, text, integer, text)', 'admin_remove_winner(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;

  -- Internal helpers are never called directly.
  foreach fn in array array['_add_member(uuid)', 'require_staff()', 'seed_default_rubrics(uuid)', 'on_hackathon_created()', 'new_invite_code()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
end $$;

revoke all on function public.hackathon_showcase(text) from public;
grant execute on function public.hackathon_showcase(text) to anon, authenticated;
