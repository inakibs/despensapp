-- Fase 7 (2/3): actividades con temporizador (lavadora, secadora…).
-- El fin lo calcula el servidor (expected_end_at); el navegador solo pinta la cuenta atrás.
-- Los avisos llegan en la fase 8: aquí solo se guardan los «interesados».

create table public.household_activities (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  icon text check (char_length(icon) <= 8),
  duration_minutes int not null check (duration_minutes between 1 and 1440),
  started_at timestamptz not null default now(),
  expected_end_at timestamptz not null,
  status text not null default 'running' check (status in ('running','finished','cancelled')),
  started_by uuid default auth.uid() references public.profiles(id) on delete set null,
  closed_at timestamptz,
  closed_by uuid references public.profiles(id) on delete set null,
  unique (id, household_id)
);
create index household_activities_household_idx on public.household_activities (household_id, status, expected_end_at);
create index household_activities_started_by_idx on public.household_activities (started_by);
create index household_activities_closed_by_idx on public.household_activities (closed_by);

create table public.activity_watchers (
  activity_id uuid not null,
  household_id uuid not null,
  user_id uuid not null,
  primary key (activity_id, user_id),
  foreign key (activity_id, household_id) references public.household_activities (id, household_id) on delete cascade,
  foreign key (household_id, user_id) references public.household_members (household_id, user_id) on delete cascade
);
create index activity_watchers_user_idx on public.activity_watchers (household_id, user_id);

alter table public.household_activities enable row level security;
alter table public.activity_watchers enable row level security;
revoke all on public.household_activities, public.activity_watchers from anon, authenticated;
grant select on public.household_activities, public.activity_watchers to authenticated;
create policy activities_select on public.household_activities for select to authenticated
  using (private.is_member(household_id));
create policy watchers_select on public.activity_watchers for select to authenticated
  using (private.is_member(household_id));

create function public.activity_start(p_household uuid, p_title text, p_icon text, p_minutes int, p_watch boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare aid uuid;
begin
  if not private.can_write(p_household) then raise exception 'not_allowed'; end if;
  if p_minutes is null or p_minutes not between 1 and 1440 then raise exception 'invalid_duration'; end if;
  insert into public.household_activities (household_id, title, icon, duration_minutes, expected_end_at)
    values (p_household, btrim(p_title), nullif(btrim(p_icon), ''), p_minutes, now() + make_interval(mins => p_minutes))
    returning id into aid;
  if coalesce(p_watch, false) then
    insert into public.activity_watchers (activity_id, household_id, user_id) values (aid, p_household, auth.uid());
  end if;
  return aid;
end $$;

-- Cierra las que ya han pasado su hora prevista (decisión del servidor, no del reloj del cliente).
create function public.activity_sync(p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_household) then raise exception 'not_allowed'; end if;
  update public.household_activities set status = 'finished', closed_at = expected_end_at
    where household_id = p_household and status = 'running' and expected_end_at <= now();
end $$;

-- 'finish' = ya está (antes de tiempo); 'cancel' = se descarta.
create function public.activity_close(p_activity uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.household_activities;
begin
  if p_action not in ('finish','cancel') then raise exception 'invalid_action'; end if;
  select * into a from public.household_activities where id = p_activity for update;
  if not found or not private.can_write(a.household_id) then raise exception 'not_allowed'; end if;
  if a.status <> 'running' then raise exception 'invalid_status'; end if;
  update public.household_activities
    set status = case p_action when 'finish' then 'finished' else 'cancelled' end,
        closed_at = now(), closed_by = auth.uid()
    where id = a.id;
end $$;

revoke all on function public.activity_start(uuid, text, text, int, boolean),
  public.activity_sync(uuid), public.activity_close(uuid, text) from public, anon;
grant execute on function public.activity_start(uuid, text, text, int, boolean),
  public.activity_sync(uuid), public.activity_close(uuid, text) to authenticated;
