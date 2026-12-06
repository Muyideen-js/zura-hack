-- Dashboard cards show each event's team size limit.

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
        'max_team_size', h.max_team_size,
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
