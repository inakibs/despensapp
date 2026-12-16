-- Fase 7 (3/3): mascotas del hogar. Ficha mínima, citas y recordatorios.
-- Sin datos de salud humana. Escrituras por RPC (security definer, comprueban private.can_write).

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  species text not null check (species in ('dog','cat','other')),
  breed text check (char_length(breed) <= 60),
  birth_date date check (birth_date <= current_date + 1),
  notes text check (char_length(notes) <= 1000),
  is_active boolean not null default true,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index pets_household_idx on public.pets (household_id, is_active);
create index pets_creator_idx on public.pets (created_by);

create table public.pet_appointments (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null,
  household_id uuid not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 120),
  starts_at timestamptz not null,
  place text check (char_length(place) <= 120),
  status text not null default 'scheduled' check (status in ('scheduled','done','cancelled')),
  created_at timestamptz not null default now(),
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade
);
create index pet_appointments_pet_idx on public.pet_appointments (pet_id, starts_at);
create index pet_appointments_household_idx on public.pet_appointments (household_id, status, starts_at);

create table public.pet_reminders (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null,
  household_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  due_date date not null,
  status text not null default 'pending' check (status in ('pending','done')),
  created_at timestamptz not null default now(),
  foreign key (pet_id, household_id) references public.pets (id, household_id) on delete cascade
);
create index pet_reminders_pet_idx on public.pet_reminders (pet_id, due_date);
create index pet_reminders_household_idx on public.pet_reminders (household_id, status, due_date);

alter table public.pets enable row level security;
alter table public.pet_appointments enable row level security;
alter table public.pet_reminders enable row level security;
revoke all on public.pets, public.pet_appointments, public.pet_reminders from anon, authenticated;
grant select on public.pets, public.pet_appointments, public.pet_reminders to authenticated;
create policy pets_select on public.pets for select to authenticated using (private.is_member(household_id));
create policy pet_appointments_select on public.pet_appointments for select to authenticated using (private.is_member(household_id));
create policy pet_reminders_select on public.pet_reminders for select to authenticated using (private.is_member(household_id));

create function public.pet_create(p_household uuid, p_name text, p_species text, p_breed text, p_birth date, p_notes text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare pid uuid;
begin
  if not private.can_write(p_household) then raise exception 'not_allowed'; end if;
  insert into public.pets (household_id, name, species, breed, birth_date, notes)
    values (p_household, btrim(p_name), p_species, nullif(btrim(p_breed), ''), p_birth, nullif(btrim(p_notes), ''))
    returning id into pid;
  return pid;
end $$;

create function public.pet_archive(p_pet uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.pets;
begin
  select * into p from public.pets where id = p_pet for update;
  if not found or not private.can_write(p.household_id) then raise exception 'not_allowed'; end if;
  update public.pets set is_active = false where id = p.id;
end $$;

create function public.pet_appointment_add(p_pet uuid, p_reason text, p_starts timestamptz, p_place text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.pets; aid uuid;
begin
  select * into p from public.pets where id = p_pet;
  if not found or not p.is_active or not private.can_write(p.household_id) then raise exception 'not_allowed'; end if;
  insert into public.pet_appointments (pet_id, household_id, reason, starts_at, place)
    values (p.id, p.household_id, btrim(p_reason), p_starts, nullif(btrim(p_place), ''))
    returning id into aid;
  return aid;
end $$;

create function public.pet_appointment_set(p_appointment uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.pet_appointments;
begin
  if p_status not in ('done','cancelled') then raise exception 'invalid_status'; end if;
  select * into a from public.pet_appointments where id = p_appointment for update;
  if not found or not private.can_write(a.household_id) then raise exception 'not_allowed'; end if;
  if a.status <> 'scheduled' then raise exception 'invalid_status'; end if;
  update public.pet_appointments set status = p_status where id = a.id;
end $$;

create function public.pet_reminder_add(p_pet uuid, p_title text, p_due date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.pets; rid uuid;
begin
  select * into p from public.pets where id = p_pet;
  if not found or not p.is_active or not private.can_write(p.household_id) then raise exception 'not_allowed'; end if;
  insert into public.pet_reminders (pet_id, household_id, title, due_date)
    values (p.id, p.household_id, btrim(p_title), p_due) returning id into rid;
  return rid;
end $$;

create function public.pet_reminder_set(p_reminder uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.pet_reminders;
begin
  select * into r from public.pet_reminders where id = p_reminder for update;
  if not found or not private.can_write(r.household_id) then raise exception 'not_allowed'; end if;
  update public.pet_reminders set status = case when p_done then 'done' else 'pending' end where id = r.id;
end $$;

revoke all on function public.pet_create(uuid, text, text, text, date, text), public.pet_archive(uuid),
  public.pet_appointment_add(uuid, text, timestamptz, text), public.pet_appointment_set(uuid, text),
  public.pet_reminder_add(uuid, text, date), public.pet_reminder_set(uuid, boolean) from public, anon;
grant execute on function public.pet_create(uuid, text, text, text, date, text), public.pet_archive(uuid),
  public.pet_appointment_add(uuid, text, timestamptz, text), public.pet_appointment_set(uuid, text),
  public.pet_reminder_add(uuid, text, date), public.pet_reminder_set(uuid, boolean) to authenticated;
