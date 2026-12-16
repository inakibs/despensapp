-- Fase 8a (2/2): centro de avisos dentro de la app y preferencias.
-- Los avisos los crea solo el servidor (private.notify); el usuario únicamente los lee y marca.
-- Textos genéricos: sin datos privados. El envío push llega en la fase 8b.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  category text not null check (category in ('tasks','activities','pets','pantry')),
  resource_type text not null check (char_length(resource_type) <= 40),
  resource_id uuid,
  title text not null check (char_length(title) between 1 and 120),
  body text check (char_length(body) <= 200),
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 200),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, household_id, created_at desc);
create index notifications_household_idx on public.notifications (household_id);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tasks boolean not null default true,
  activities boolean not null default true,
  pets boolean not null default true,
  pantry boolean not null default true,
  quiet_enabled boolean not null default true,
  quiet_start time not null default '22:00',
  quiet_end time not null default '08:00',
  timezone text not null default 'Europe/Madrid' check (char_length(timezone) <= 64),
  updated_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
revoke all on public.notifications, public.notification_preferences from anon, authenticated;
grant select on public.notifications, public.notification_preferences to authenticated;
-- Solo los propios y mientras siga siendo miembro del hogar.
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid() and private.is_member(household_id));
create policy notification_preferences_select on public.notification_preferences for select to authenticated
  using (user_id = auth.uid());

-- Crea un aviso para un miembro activo si su preferencia de esa categoría lo permite.
-- Idempotente por (user_id, dedupe_key). Interno: sin ejecución para clientes.
create function private.notify(
  p_user uuid, p_household uuid, p_category text, p_resource_type text, p_resource_id uuid,
  p_title text, p_body text, p_dedupe text) returns void
language plpgsql security definer set search_path = '' as $$
declare allowed boolean;
begin
  if not exists (select 1 from public.household_members m
    where m.household_id = p_household and m.user_id = p_user and m.status = 'active') then
    return;
  end if;
  select case p_category when 'tasks' then tasks when 'activities' then activities
    when 'pets' then pets else pantry end
    into allowed from public.notification_preferences where user_id = p_user;
  if coalesce(allowed, true) = false then return; end if;
  insert into public.notifications (user_id, household_id, category, resource_type, resource_id, title, body, dedupe_key)
    values (p_user, p_household, p_category, p_resource_type, p_resource_id, p_title, p_body, p_dedupe)
    on conflict (user_id, dedupe_key) do nothing;
end $$;
revoke all on function private.notify(uuid, uuid, text, text, uuid, text, text, text) from public, anon, authenticated;

create function public.notification_mark_read(p_notification uuid) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = coalesce(read_at, now())
    where id = p_notification and user_id = auth.uid();
$$;

create function public.notification_mark_all_read(p_household uuid) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
    where user_id = auth.uid() and household_id = p_household and read_at is null;
$$;

create function public.notification_preferences_save(
  p_tasks boolean, p_activities boolean, p_pets boolean, p_pantry boolean,
  p_quiet boolean, p_start time, p_end time, p_timezone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  insert into public.notification_preferences
    (user_id, tasks, activities, pets, pantry, quiet_enabled, quiet_start, quiet_end, timezone)
    values (auth.uid(), p_tasks, p_activities, p_pets, p_pantry, p_quiet, p_start, p_end, p_timezone)
  on conflict (user_id) do update set tasks = excluded.tasks, activities = excluded.activities,
    pets = excluded.pets, pantry = excluded.pantry, quiet_enabled = excluded.quiet_enabled,
    quiet_start = excluded.quiet_start, quiet_end = excluded.quiet_end,
    timezone = excluded.timezone, updated_at = now();
end $$;

revoke all on function public.notification_mark_read(uuid), public.notification_mark_all_read(uuid),
  public.notification_preferences_save(boolean, boolean, boolean, boolean, boolean, time, time, text)
  from public, anon;
grant execute on function public.notification_mark_read(uuid), public.notification_mark_all_read(uuid),
  public.notification_preferences_save(boolean, boolean, boolean, boolean, boolean, time, time, text)
  to authenticated;

-- Al cerrarse por tiempo una actividad, se avisa a quienes pidieron el aviso.
create or replace function public.activity_sync(p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a record; w record;
begin
  if not private.is_member(p_household) then raise exception 'not_allowed'; end if;
  for a in
    update public.household_activities set status = 'finished', closed_at = expected_end_at
      where household_id = p_household and status = 'running' and expected_end_at <= now()
      returning id, title
  loop
    for w in select user_id from public.activity_watchers where activity_id = a.id loop
      perform private.notify(w.user_id, p_household, 'activities', 'activity', a.id,
        'Actividad terminada', a.title, 'activity:' || a.id);
    end loop;
  end loop;
end $$;
