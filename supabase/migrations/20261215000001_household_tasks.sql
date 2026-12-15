-- Fase 7 (1/3): tareas del hogar. Definición de tarea separada de sus ocurrencias.
-- Todas las escrituras pasan por RPC (security definer, comprueban private.can_write).

create table public.household_tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (char_length(description) <= 1000),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  recurrence text not null default 'none' check (recurrence in ('none','daily','weekly','monthly')),
  recurrence_every int not null default 1 check (recurrence_every between 1 and 52),
  is_active boolean not null default true,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, household_id)
);
create index household_tasks_household_idx on public.household_tasks (household_id, is_active);
create index household_tasks_creator_idx on public.household_tasks (created_by);

create table public.task_assignments (
  task_id uuid not null,
  household_id uuid not null,
  user_id uuid not null,
  primary key (task_id, user_id),
  foreign key (task_id, household_id) references public.household_tasks (id, household_id) on delete cascade,
  foreign key (household_id, user_id) references public.household_members (household_id, user_id) on delete cascade
);
create index task_assignments_user_idx on public.task_assignments (household_id, user_id);

create table public.task_occurrences (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  household_id uuid not null,
  due_date date not null,
  status text not null default 'pending' check (status in ('pending','done','skipped','cancelled')),
  completed_at timestamptz,
  completed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (task_id, household_id) references public.household_tasks (id, household_id) on delete cascade
);
create index task_occurrences_task_idx on public.task_occurrences (task_id);
create index task_occurrences_due_idx on public.task_occurrences (household_id, status, due_date);
create index task_occurrences_completed_by_idx on public.task_occurrences (completed_by);
create unique index task_occurrences_one_pending on public.task_occurrences (task_id) where status = 'pending';

alter table public.household_tasks enable row level security;
alter table public.task_assignments enable row level security;
alter table public.task_occurrences enable row level security;
revoke all on public.household_tasks, public.task_assignments, public.task_occurrences from anon, authenticated;
grant select on public.household_tasks, public.task_assignments, public.task_occurrences to authenticated;
create policy tasks_select on public.household_tasks for select to authenticated
  using (private.is_member(household_id));
create policy assignments_select on public.task_assignments for select to authenticated
  using (private.is_member(household_id));
create policy occurrences_select on public.task_occurrences for select to authenticated
  using (private.is_member(household_id));

create function public.task_create(
  p_household uuid, p_title text, p_description text, p_priority text,
  p_due date, p_recurrence text, p_every int, p_assignees uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare tid uuid; u uuid;
begin
  if not private.can_write(p_household) then raise exception 'not_allowed'; end if;
  foreach u in array coalesce(p_assignees, '{}') loop
    if not exists (select 1 from public.household_members m
      where m.household_id = p_household and m.user_id = u and m.status = 'active') then
      raise exception 'invalid_assignee';
    end if;
  end loop;
  insert into public.household_tasks
    (household_id, title, description, priority, recurrence, recurrence_every)
    values (p_household, btrim(p_title), nullif(btrim(p_description), ''), coalesce(p_priority, 'normal'),
      coalesce(p_recurrence, 'none'), coalesce(p_every, 1))
    returning id into tid;
  insert into public.task_occurrences (task_id, household_id, due_date) values (tid, p_household, p_due);
  insert into public.task_assignments (task_id, household_id, user_id)
    select tid, p_household, x from unnest(coalesce(p_assignees, '{}')) x;
  return tid;
end $$;

-- Completa u omite la ocurrencia y, si la tarea se repite, crea la siguiente (primera fecha
-- posterior a la actual que no esté ya en el pasado).
create function public.task_close(p_occurrence uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.task_occurrences; t public.household_tasks; next_due date; step interval; guard int := 0;
begin
  if p_action not in ('done','skip') then raise exception 'invalid_action'; end if;
  select * into o from public.task_occurrences where id = p_occurrence for update;
  if not found or not private.can_write(o.household_id) then raise exception 'not_allowed'; end if;
  if o.status <> 'pending' then raise exception 'invalid_status'; end if;
  select * into t from public.household_tasks where id = o.task_id;
  update public.task_occurrences set status = case p_action when 'done' then 'done' else 'skipped' end,
    completed_at = now(), completed_by = auth.uid() where id = o.id;
  if t.is_active and t.recurrence <> 'none' then
    step := case t.recurrence
      when 'daily' then make_interval(days => t.recurrence_every)
      when 'weekly' then make_interval(days => 7 * t.recurrence_every)
      else make_interval(months => t.recurrence_every) end;
    next_due := o.due_date + step;
    while next_due < current_date and guard < 4000 loop
      next_due := next_due + step;
      guard := guard + 1;
    end loop;
    insert into public.task_occurrences (task_id, household_id, due_date) values (t.id, t.household_id, next_due);
  end if;
end $$;

create function public.task_reschedule(p_occurrence uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.task_occurrences;
begin
  select * into o from public.task_occurrences where id = p_occurrence for update;
  if not found or not private.can_write(o.household_id) then raise exception 'not_allowed'; end if;
  if o.status <> 'pending' then raise exception 'invalid_status'; end if;
  update public.task_occurrences set due_date = p_date where id = o.id;
end $$;

-- Archiva la tarea (deja de repetirse) y cancela su ocurrencia pendiente.
create function public.task_archive(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.household_tasks;
begin
  select * into t from public.household_tasks where id = p_task for update;
  if not found or not private.can_write(t.household_id) then raise exception 'not_allowed'; end if;
  update public.household_tasks set is_active = false where id = t.id;
  update public.task_occurrences set status = 'cancelled' where task_id = t.id and status = 'pending';
end $$;

revoke all on function public.task_create(uuid, text, text, text, date, text, int, uuid[]),
  public.task_close(uuid, text), public.task_reschedule(uuid, date), public.task_archive(uuid)
  from public, anon;
grant execute on function public.task_create(uuid, text, text, text, date, text, int, uuid[]),
  public.task_close(uuid, text), public.task_reschedule(uuid, date), public.task_archive(uuid)
  to authenticated;
