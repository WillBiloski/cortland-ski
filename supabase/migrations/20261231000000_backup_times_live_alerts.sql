-- Backups, trail times, friends on the map, and alerts.
--
-- This adds two kinds of position to the server, each with its own rule:
--   backups         only you can ever read them
--   live positions  friends, only while you choose to share, only at the resort

-- Backups ------------------------------------------------------------------

alter table public.profiles add column keeps_backup boolean not null default true;
grant update (keeps_backup) on public.profiles to authenticated;

create table public.backups (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  id uuid not null,
  started_at timestamptz not null,
  analysis int not null,
  summary jsonb not null check (pg_column_size(summary) < 500000),
  track text not null check (octet_length(track) < 1500000),
  saved_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.backups enable row level security;
create policy "your backups are yours alone" on public.backups
  for all to authenticated using (user_id = (select auth.uid()))
  -- Refused while backup is off, whatever the app does.
  with check (user_id = (select auth.uid()) and (select keeps_backup from public.profiles where id = (select auth.uid())));

create function private.drop_backups() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.backups where user_id = new.id;
  return null;
end;
$$;
create trigger drop_backups after update of keeps_backup on public.profiles
  for each row when (old.keeps_backup and not new.keeps_backup) execute function private.drop_backups();
revoke all on function private.drop_backups() from public;

-- Trail times --------------------------------------------------------------

-- One row per timed go down a trail. Filled in from the days people share, so
-- nobody can write a time that isn't part of a day.
create table public.trail_times (
  session_id uuid not null references public.ski_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  trail text not null,
  at bigint not null, -- when the first mark was crossed, in milliseconds
  season text not null,
  seconds real not null check (seconds between 5 and 7200),
  top_mps real not null check (top_mps between 0 and 45),
  dist_m real not null check (dist_m between 100 and 20000),
  stopped_s real not null check (stopped_s between 0 and 7200),
  splits real[] not null check (cardinality(splits) between 2 and 101),
  primary key (session_id, trail, at),
  check (dist_m / seconds <= 45)
);
create index trail_times_user on public.trail_times (user_id, trail, seconds);

create function private.collect_times() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.trail_times where session_id = new.id;
  insert into public.trail_times (session_id, user_id, trail, at, season, seconds, top_mps, dist_m, stopped_s, splits)
  select new.id, new.user_id, x.trail, x.at, new.season, x.seconds, x.top_mps, x.dist_m, x.stopped_s, x.splits
  from jsonb_array_elements(new.detail) run,
    jsonb_to_recordset(case when jsonb_typeof(run -> 'times') = 'array' then run -> 'times' else '[]' end)
      as x (trail text, at bigint, seconds real, top_mps real, dist_m real, stopped_s real, splits real[])
  -- One impossible time shouldn't stop the whole day from being saved.
  where x.trail is not null and x.at is not null
    and x.seconds between 5 and 7200 and x.top_mps between 0 and 45
    and x.dist_m between 100 and 20000 and x.dist_m / x.seconds <= 45
    and x.stopped_s between 0 and 7200 and cardinality(x.splits) between 2 and 101
  on conflict do nothing;
  return null;
end;
$$;
revoke all on function private.collect_times() from public;
create trigger collect_times after insert or update of detail, season on public.ski_sessions
  for each row execute function private.collect_times();

alter table public.trail_times enable row level security;
create policy "see your own times and those friends share" on public.trail_times
  for select to authenticated using (
    user_id = (select auth.uid())
    or (private.are_friends((select auth.uid()), user_id) and private.shares(user_id))
  );

-- Everyone's best on each trail: you and your friends. No season means all time.
-- Runs with your own access, so the rule above decides who is included.
create function public.trail_bests(p_season text default null, p_trail text default null) returns table (
  trail text, user_id uuid, display_name text, session_id uuid, at bigint, seconds real
)
language sql stable security invoker set search_path = '' as $$
  select distinct on (t.trail, t.user_id) t.trail, t.user_id, p.display_name, t.session_id, t.at, t.seconds
  from public.profiles p
  join public.trail_times t on t.user_id = p.id
  where (p.id = auth.uid() or private.are_friends(auth.uid(), p.id))
    and (p_season is null or t.season = p_season)
    and (p_trail is null or t.trail = p_trail)
  order by t.trail, t.user_id, t.seconds, t.at;
$$;

-- Friends on the map -------------------------------------------------------

-- Only the latest position, never a trail of them. The limits are the edges of
-- the resort, so the server can't hold a position from anywhere else.
create table public.live_positions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  lat double precision not null check (lat between 42.486 and 42.518),
  lon double precision not null check (lon between -76.162 and -76.118),
  at timestamptz not null
);

alter table public.live_positions enable row level security;
create policy "see yourself and friends from the last hour" on public.live_positions
  for select to authenticated using (
    user_id = (select auth.uid())
    or (at > now() - interval '1 hour' and private.are_friends((select auth.uid()), user_id))
  );
create policy "stop sharing" on public.live_positions
  for delete to authenticated using (user_id = (select auth.uid()));

create function public.share_position(p_lat double precision, p_lon double precision, p_seconds_ago int default 0) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.live_positions where at < now() - interval '2 hours';
  insert into public.live_positions (user_id, lat, lon, at)
    values (auth.uid(), p_lat, p_lon, now() - make_interval(secs => least(greatest(p_seconds_ago, 0), 3600)))
    on conflict (user_id) do update set lat = excluded.lat, lon = excluded.lon, at = excluded.at;
end;
$$;

create function public.friends_live() returns table (
  user_id uuid, display_name text, lat double precision, lon double precision, at timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select l.user_id, p.display_name, l.lat, l.lon, l.at
  from public.live_positions l join public.profiles p on p.id = l.user_id
  where l.user_id <> auth.uid();
$$;

-- Alerts -------------------------------------------------------------------

-- One row per phone.
create table public.alerts (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[^\]]{1,200}\]$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  snow_inches int check (snow_inches between 1 and 24), -- null means no snow alerts
  trails text[] not null default '{}' check (cardinality(trails) <= 100),
  lifts text[] not null default '{}' check (cardinality(lifts) <= 20),
  updated_at timestamptz not null default now()
);
create index alerts_user on public.alerts (user_id);

alter table public.alerts enable row level security;
create policy "see your own alerts" on public.alerts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "turn off your own alerts" on public.alerts
  for delete to authenticated using (user_id = (select auth.uid()));

-- A phone that changes hands keeps its token, so saving moves it to whoever is
-- signed in. That needs more access than the rules above give.
create function public.save_alerts(p_token text, p_snow_inches int, p_trails text[], p_lifts text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.alerts (token, user_id, snow_inches, trails, lifts)
    values (p_token, auth.uid(), p_snow_inches, p_trails, p_lifts)
    on conflict (token) do update set user_id = excluded.user_id, snow_inches = excluded.snow_inches,
      trails = excluded.trails, lifts = excluded.lifts, updated_at = now();
end;
$$;

-- What the alerts job saw last time. Nobody but the job can touch it.
create table public.alert_state (
  only_row boolean primary key default true check (only_row),
  checked_at timestamptz not null default '-infinity',
  seen jsonb not null default '{}'
);
insert into public.alert_state default values;
alter table public.alert_state enable row level security;

-- Lets one check run at a time, and no more than one every four minutes, so
-- calling the job over and over does nothing. Returns null when it's too soon.
create function public.claim_alert_check() returns jsonb
language sql security definer set search_path = '' as $$
  update public.alert_state set checked_at = now()
    where checked_at < now() - interval '4 minutes' returning seen;
$$;

-- Access -------------------------------------------------------------------

revoke all on public.backups, public.trail_times, public.live_positions, public.alerts, public.alert_state from anon, authenticated;
grant select, insert, update, delete on public.backups to authenticated;
grant select on public.trail_times to authenticated;
grant select, delete on public.live_positions, public.alerts to authenticated;
grant select, delete on public.alerts to service_role;
grant select, update on public.alert_state to service_role;

revoke all on function public.trail_bests, public.share_position, public.friends_live, public.save_alerts, public.claim_alert_check from public, anon, authenticated;
grant execute on function public.trail_bests, public.share_position, public.friends_live, public.save_alerts to authenticated;
grant execute on function public.claim_alert_check to service_role;

-- Days shared before this was added.
update public.ski_sessions set detail = detail;
