-- Accounts, friends and shared ski days.
--
-- What friends can see: totals, runs and trail names.
-- What never leaves the phone: GPS positions.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- People -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  shares_stats boolean not null default true,
  created_at timestamptz not null default now()
);

-- One row per pair, smaller id first, so a pair can never have two.
create table public.friendships (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b),
  check (requested_by in (a, b))
);
create index friendships_b on public.friendships (b);

create table public.blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

-- Ski days -----------------------------------------------------------------

create table public.ski_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  season text not null check (season ~ '^\d{4}-\d{2}$'),
  runs int not null check (runs between 0 and 300),
  drop_m real not null check (drop_m between 0 and 60000),
  dist_m real not null check (dist_m between 0 and 500000),
  top_mps real not null check (top_mps between 0 and 45),
  moving_s real not null check (moving_s between 0 and 100000),
  trails text[] not null default '{}' check (cardinality(trails) <= 200),
  detail jsonb not null default '[]' check (jsonb_typeof(detail) = 'array' and pg_column_size(detail) < 200000),
  created_at timestamptz not null default now(),
  check (ended_at >= started_at)
);
create index ski_sessions_user on public.ski_sessions (user_id, started_at desc);

-- Rules --------------------------------------------------------------------

-- These run as their owner so that a rule on one table can look at another.
create function private.are_friends(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.a = least(x, y) and f.b = greatest(x, y) and f.accepted
  );
$$;

create function private.shares(who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.shares_stats from public.profiles p where p.id = who), false);
$$;

create function private.linked(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f where f.a = least(x, y) and f.b = greatest(x, y)
  ) or exists (
    select 1 from public.blocks k where k.blocker = x and k.blocked = y
  );
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.ski_sessions enable row level security;

create policy "see yourself and people you are linked to" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or private.linked((select auth.uid()), id));
create policy "create your own profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "edit your own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "see your own friendships" on public.friendships
  for select to authenticated using ((select auth.uid()) in (a, b));
create policy "end your own friendships" on public.friendships
  for delete to authenticated using ((select auth.uid()) in (a, b));

create policy "see your own blocks" on public.blocks
  for select to authenticated using (blocker = (select auth.uid()));
create policy "undo your own blocks" on public.blocks
  for delete to authenticated using (blocker = (select auth.uid()));

create policy "see your own days and those friends share" on public.ski_sessions
  for select to authenticated using (
    user_id = (select auth.uid())
    or (private.are_friends((select auth.uid()), user_id) and private.shares(user_id))
  );
create policy "add your own days" on public.ski_sessions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "edit your own days" on public.ski_sessions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete your own days" on public.ski_sessions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Friendships and blocks are only made through the functions below.
revoke all on public.profiles, public.friendships, public.blocks, public.ski_sessions from anon, authenticated;
grant select on public.profiles, public.friendships, public.blocks, public.ski_sessions to authenticated;
grant insert (id, username, display_name, shares_stats) on public.profiles to authenticated;
grant update (username, display_name, shares_stats) on public.profiles to authenticated;
grant delete on public.friendships, public.blocks to authenticated;
grant insert, update, delete on public.ski_sessions to authenticated;

-- Actions ------------------------------------------------------------------

-- Ask to be friends by exact username. There is no way to browse or search
-- people, and being blocked looks the same as the name not existing.
create function public.request_friend(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid;
  existing public.friendships;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then
    raise exception 'no_profile';
  end if;
  select id into them from public.profiles where username = lower(btrim(p_username));
  if them = me then raise exception 'self'; end if;
  if them is null or exists (
    select 1 from public.blocks where (blocker = them and blocked = me) or (blocker = me and blocked = them)
  ) then
    raise exception 'not_found';
  end if;

  select * into existing from public.friendships where a = least(me, them) and b = greatest(me, them) for update;
  if found then
    if existing.accepted then return 'already_friends'; end if;
    if existing.requested_by = me then return 'already_requested'; end if;
    update public.friendships set accepted = true where a = existing.a and b = existing.b;
    return 'accepted'; -- they had already asked
  end if;

  if (select count(*) from public.friendships where requested_by = me and not accepted) >= 50 then
    raise exception 'too_many_requests';
  end if;
  insert into public.friendships (a, b, requested_by) values (least(me, them), greatest(me, them), me)
    on conflict do nothing;
  return 'requested';
end;
$$;

create function public.accept_friend(p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.friendships set accepted = true
    where a = least(auth.uid(), p_user) and b = greatest(auth.uid(), p_user)
      and requested_by = p_user and not accepted;
  return found;
end;
$$;

create function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.linked(auth.uid(), p_user) then raise exception 'not_found'; end if;
  delete from public.friendships where a = least(auth.uid(), p_user) and b = greatest(auth.uid(), p_user);
  insert into public.blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
end;
$$;

-- Season totals for you and your friends. Runs with your own access, so the
-- rules above decide whose days are counted.
create function public.leaderboard(p_season text) returns table (
  user_id uuid, username text, display_name text, shares_stats boolean,
  days bigint, runs bigint, drop_m double precision, dist_m double precision,
  top_mps real, trails bigint, last_day timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.username, p.display_name, p.shares_stats,
    count(distinct (s.started_at at time zone 'America/New_York')::date),
    coalesce(sum(s.runs), 0),
    coalesce(sum(s.drop_m::double precision), 0),
    coalesce(sum(s.dist_m::double precision), 0),
    coalesce(max(s.top_mps), 0::real),
    (select count(distinct t) from public.ski_sessions x, unnest(x.trails) t
      where x.user_id = p.id and x.season = p_season),
    max(s.started_at)
  from public.profiles p
  left join public.ski_sessions s on s.user_id = p.id and s.season = p_season
  where p.id = auth.uid() or private.are_friends(auth.uid(), p.id)
  group by p.id;
$$;

-- Removes the account and, through the cascades above, everything it owns.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.request_friend, public.accept_friend, public.block_user,
  public.leaderboard, public.delete_account from public, anon;
grant execute on function public.request_friend, public.accept_friend, public.block_user,
  public.leaderboard, public.delete_account to authenticated;
