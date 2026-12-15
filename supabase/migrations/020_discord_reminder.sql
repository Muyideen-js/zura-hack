-- One-off reminder on Friday 18 December, 9:00 AM WAT (08:00 UTC), to Beta Edition registrants
-- who still haven't connected Discord. The cron job removes itself after it runs.

create or replace function public.email_discord_reminder()
returns integer language plpgsql security definer set search_path = public as $$
declare
  h public.hackathons%rowtype;
  r record;
  n integer := 0;
begin
  select * into h from public.hackathons where slug = 'beta-edition';
  if not found or not h.discord_required then return 0; end if;
  for r in
    select reg.* from public.registrations reg
    where reg.hackathon_id = h.id and reg.status <> 'cancelled' and reg.user_id is not null
      and not exists (select 1 from public.registration_discord d where d.registration_id = reg.id)
    order by reg.created_at
  loop
    perform public.email_enqueue(r.email, 'discord_reminder', 'discord_reminder:' || r.id, h.id, jsonb_build_object(
      'subject', 'Reminder: connect Discord before you submit',
      'preheader', 'Submissions close Sunday. Your team can''t submit until everyone connects.',
      'kicker', 'Reminder',
      'title', public.first_name(r.user_id, r.name) || ', you haven''t connected Discord yet.',
      'intro', 'Submissions for ' || h.name || ' close on Sunday. Everyone on your team must connect Discord before you can submit. It takes one minute.',
      'steps', jsonb_build_array(
        jsonb_build_array('Open the event page', 'Sign in with the email you registered with.'),
        jsonb_build_array('Press Connect Discord', 'Approve on Discord. You join the server with the Builder role.'),
        jsonb_build_array('Check your team', 'Make sure every teammate has connected too.')
      ),
      'rows', jsonb_build_array(
        jsonb_build_array('Submissions close', public.email_when(coalesce(h.submission_closes_at, h.ends_at), h.timezone))
      ),
      'cta_label', 'Connect Discord',
      'cta_url', public.email_site() || '/hackathon/' || h.slug || '#join',
      'outro', 'Use the button above, not a plain invite link. Joining from an invite link does not give you the Builder role.',
      'reason', 'You are getting this email because you registered for ' || h.name || ' and haven''t connected Discord yet.'
    ));
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.email_discord_reminder() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'discord-reminder-fri';
select cron.schedule('discord-reminder-fri', '0 8 18 12 *',
  $job$select public.email_discord_reminder(); select cron.unschedule('discord-reminder-fri');$job$);

select jobname, schedule, active from cron.job where jobname = 'discord-reminder-fri';
