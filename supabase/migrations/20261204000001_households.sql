-- 0003_households: hogares, miembros y roles
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  status text not null default 'active' check (status in ('active','archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','admin','member','viewer')),
  status text not null default 'active' check (status in ('active','left','removed')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user_idx on public.household_members (user_id, status);
create index households_created_by_idx on public.households (created_by);

-- Helpers SECURITY DEFINER para evitar recursión en las políticas.
-- Solo responden sobre auth.uid(); viven en un esquema no expuesto.
create function private.is_member(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid())
      and m.status = 'active')
$$;
create function private.has_role(hid uuid, roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid())
      and m.status = 'active' and m.role = any(roles))
$$;
-- Para escrituras en módulos: además exige hogar no archivado
create function private.can_write(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(hid, array['owner','admin','member'])
    and exists (select 1 from public.households h
      where h.id = hid and h.status = 'active')
$$;
create function private.shares_household(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1
    from public.household_members me
    join public.household_members them using (household_id)
    where me.user_id = (select auth.uid()) and me.status = 'active'
      and them.user_id = other and them.status = 'active')
$$;
revoke all on function private.is_member(uuid), private.has_role(uuid, text[]),
  private.can_write(uuid), private.shares_household(uuid) from public;
grant execute on function private.is_member(uuid), private.has_role(uuid, text[]),
  private.can_write(uuid), private.shares_household(uuid) to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
revoke all on public.households, public.household_members from anon, authenticated;
grant select on public.households, public.household_members to authenticated;
grant update (name) on public.households to authenticated;

create policy households_select on public.households
  for select to authenticated using (private.is_member(id));
create policy households_rename on public.households
  for update to authenticated
  using (status = 'active' and private.has_role(id, array['owner','admin']))
  with check (private.has_role(id, array['owner','admin']));
create policy members_select on public.household_members
  for select to authenticated using (private.is_member(household_id));
create policy profiles_select_comembers on public.profiles
  for select to authenticated using (private.shares_household(id));
-- Altas, bajas y roles: solo mediante las funciones de abajo

create trigger households_updated_at before update on public.households
  for each row execute function private.set_updated_at();
create trigger members_updated_at before update on public.household_members
  for each row execute function private.set_updated_at();

-- Siempre al menos un owner; el bloqueo evita carreras entre dos owners
create function private.ensure_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.households where id = old.household_id for update;
  if found and not exists (select 1 from public.household_members
      where household_id = old.household_id
        and role = 'owner' and status = 'active') then
    raise exception 'household_requires_owner';
  end if;
  return null;
end $$;
create constraint trigger members_keep_owner
  after update or delete on public.household_members
  deferrable initially deferred
  for each row execute function private.ensure_owner();

create function public.create_household(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); hid uuid;
begin
  if uid is null or not exists (select 1 from auth.users
      where id = uid and email_confirmed_at is not null) then
    raise exception 'not_allowed';
  end if;
  insert into public.households (name, created_by)
    values (btrim(p_name), uid) returning id into hid;
  insert into public.household_members (household_id, user_id, role)
    values (hid, uid, 'owner');
  return hid;
end $$;

create function public.leave_household(p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.household_members set status = 'left'
    where household_id = p_household and user_id = auth.uid()
      and status = 'active';
  if not found then raise exception 'not_allowed'; end if;
end $$;

-- p_role null = expulsar. Admin solo gestiona member/viewer.
create function public.set_member(p_household uuid, p_user uuid, p_role text)
returns void
language plpgsql security definer set search_path = '' as $$
declare actor text; target text;
begin
  perform 1 from public.households
    where id = p_household and status = 'active' for update;
  if not found then raise exception 'not_allowed'; end if;
  select role into actor from public.household_members
    where household_id = p_household and user_id = auth.uid() and status = 'active';
  select role into target from public.household_members
    where household_id = p_household and user_id = p_user and status = 'active';
  if actor is null or target is null or not (
       actor = 'owner'
       or (actor = 'admin' and target in ('member','viewer')
           and coalesce(p_role, 'viewer') in ('member','viewer'))
     ) then
    raise exception 'not_allowed';
  end if;
  update public.household_members
    set role = coalesce(p_role, role),
        status = case when p_role is null then 'removed' else 'active' end
    where household_id = p_household and user_id = p_user;
end $$;

create function public.set_household_status(p_household uuid, p_status text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(p_household, array['owner']) then
    raise exception 'not_allowed';
  end if;
  update public.households set status = p_status where id = p_household;
end $$;

revoke all on function public.create_household(text), public.leave_household(uuid),
  public.set_member(uuid, uuid, text), public.set_household_status(uuid, text)
  from public, anon;
grant execute on function public.create_household(text), public.leave_household(uuid),
  public.set_member(uuid, uuid, text), public.set_household_status(uuid, text)
  to authenticated;
