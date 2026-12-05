# Supabase setup

The application expects these local environment variables in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

The publishable key is safe for browser code only when Row Level Security policies are enabled. Never put a Supabase secret or `service_role` key in `.env.local` with a `NEXT_PUBLIC_` prefix, commit it, or send it to the browser.

## Create the platform tables

Open the Supabase project **SQL Editor**, create a new query, paste the contents of:

```text
supabase/migrations/001_hackathon_platform.sql
```

Run the query. It creates the initial tables for hackathons, registrations, teams, tracks, projects, judges, rubrics, scores, winners, and newsletter subscribers.

The app will connect the public event page and registration form after an initial hackathon record is created. The next migration will add organizer roles, authenticated dashboards, judge access, and private participant policies.
