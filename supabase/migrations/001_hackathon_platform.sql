-- Zura Hack platform foundation.
-- Run this migration in Supabase SQL Editor before connecting the app forms.

create table if not exists public.hackathons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  summary text,
  description text,
  status text not null default 'draft' check (status in ('draft', 'published', 'registration_open', 'live', 'judging', 'completed', 'archived')),
  format text not null default 'both' check (format in ('in_person', 'online', 'both')),
  timezone text not null default 'Africa/Lagos',
  venue_name text,
  venue_address text,
  starts_at timestamptz,
  ends_at timestamptz,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  submission_opens_at timestamptz,
  submission_closes_at timestamptz,
  hero_image text,
  rules text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  phone text,
  role text not null default 'participant' check (role in ('participant', 'judge', 'organizer', 'admin')),
  bio text,
  skills text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  phone text,
  format text not null check (format in ('In-person', 'Online', 'Both')),
  role text not null,
  level text not null,
  skills text,
  team_preference text,
  idea text,
  newsletter_consent boolean not null default false,
  status text not null default 'registered' check (status in ('registered', 'confirmed', 'cancelled', 'checked_in')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  name text not null,
  invite_code text not null unique default encode(gen_random_bytes(6), 'hex'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_lead boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  slug text not null,
  name text not null,
  description text,
  prize text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (hackathon_id, slug)
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  track_id uuid references public.tracks(id) on delete set null,
  name text not null,
  tagline text,
  description text,
  demo_url text,
  repo_url text,
  video_url text,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'under_review', 'winner', 'disqualified')),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hackathon_id, team_id)
);

create table if not exists public.judges (
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid references public.tracks(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (hackathon_id, user_id, track_id)
);

create table if not exists public.rubrics (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  name text not null,
  description text,
  weight numeric not null default 1 check (weight > 0),
  position integer not null default 0
);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  rubric_id uuid not null references public.rubrics(id) on delete cascade,
  judge_id uuid not null references auth.users(id) on delete cascade,
  score numeric not null check (score >= 0),
  feedback text,
  submitted_at timestamptz not null default now(),
  unique (project_id, rubric_id, judge_id)
);

create table if not exists public.winners (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  track_id uuid references public.tracks(id) on delete set null,
  title text not null,
  position integer,
  prize text,
  announced_at timestamptz,
  unique (hackathon_id, project_id, title)
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists registrations_hackathon_idx on public.registrations(hackathon_id);
create index if not exists registrations_email_idx on public.registrations(lower(email));
create unique index if not exists registrations_hackathon_email_unique on public.registrations(hackathon_id, lower(email));
create index if not exists projects_hackathon_idx on public.projects(hackathon_id);
create index if not exists scores_project_idx on public.scores(project_id);

-- Public pages can read published hackathons, tracks, projects, and winners.
alter table public.hackathons enable row level security;
alter table public.profiles enable row level security;
alter table public.registrations enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.tracks enable row level security;
alter table public.projects enable row level security;
alter table public.judges enable row level security;
alter table public.rubrics enable row level security;
alter table public.scores enable row level security;
alter table public.winners enable row level security;
alter table public.newsletter_subscribers enable row level security;

create policy "Anyone can view published hackathons"
  on public.hackathons for select using (status <> 'draft');

create policy "Anyone can view tracks for visible hackathons"
  on public.tracks for select using (
    exists (select 1 from public.hackathons h where h.id = hackathon_id and h.status <> 'draft')
  );

create policy "Anyone can view published winners"
  on public.winners for select using (
    exists (select 1 from public.hackathons h where h.id = hackathon_id and h.status in ('completed', 'archived'))
  );

-- Public registration is intentionally insert-only. Admin reads and updates will be
-- added through authenticated server-side policies in the next migration.
create policy "Anyone can register for a non-draft hackathon"
  on public.registrations for insert with check (
    exists (select 1 from public.hackathons h where h.id = hackathon_id and h.status in ('published', 'registration_open'))
  );

create policy "Users can view their own registrations"
  on public.registrations for select using (auth.uid() = user_id);

create policy "Anyone can subscribe to the newsletter"
  on public.newsletter_subscribers for insert with check (true);
