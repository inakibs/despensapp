-- Batch cooking básico: una sesión de preparación por plan semanal, con checklist.
-- No consume stock de la despensa ni toca el menú.

create table public.batch_cooking_sessions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  meal_plan_id uuid not null,
  session_date date not null,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (meal_plan_id, household_id)
    references public.meal_plans (id, household_id) on delete cascade,
  unique (meal_plan_id),
  unique (id, household_id)
);
create index batch_sessions_household_idx on public.batch_cooking_sessions (household_id);
create index batch_sessions_creator_idx on public.batch_cooking_sessions (created_by);

create table public.batch_cooking_tasks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  household_id uuid not null,
  recipe_id uuid references public.recipes(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  position int not null default 0,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (session_id, household_id)
    references public.batch_cooking_sessions (id, household_id) on delete cascade
);
create index batch_tasks_session_idx on public.batch_cooking_tasks (session_id, position);
create index batch_tasks_recipe_idx on public.batch_cooking_tasks (recipe_id);

alter table public.batch_cooking_sessions enable row level security;
alter table public.batch_cooking_tasks enable row level security;
revoke all on public.batch_cooking_sessions, public.batch_cooking_tasks from anon, authenticated;
grant select on public.batch_cooking_sessions, public.batch_cooking_tasks to authenticated;
-- Las sesiones nacen por RPC (que siembra las tareas desde el menú); solo se puede cambiar la fecha.
grant update (session_date), delete on public.batch_cooking_sessions to authenticated;
grant insert (session_id, household_id, title, position),
  update (title, position, done, done_at), delete on public.batch_cooking_tasks to authenticated;

create policy batch_sessions_select on public.batch_cooking_sessions for select to authenticated
  using (private.is_member(household_id));
create policy batch_sessions_update on public.batch_cooking_sessions for update to authenticated
  using (private.can_write(household_id)) with check (private.can_write(household_id));
create policy batch_sessions_delete on public.batch_cooking_sessions for delete to authenticated
  using (private.can_write(household_id));

create policy batch_tasks_select on public.batch_cooking_tasks for select to authenticated
  using (private.is_member(household_id));
create policy batch_tasks_insert on public.batch_cooking_tasks for insert to authenticated
  with check (private.can_write(household_id));
create policy batch_tasks_update on public.batch_cooking_tasks for update to authenticated
  using (private.can_write(household_id)) with check (private.can_write(household_id));
create policy batch_tasks_delete on public.batch_cooking_tasks for delete to authenticated
  using (private.can_write(household_id));

-- Crea la sesión del plan y la siembra con una tarea de cocinado por receta distinta
-- del menú (y otra de congelado si la receta es apta). Idempotente por plan.
create function public.batch_cooking_create(p_plan uuid, p_date date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid; sid uuid; pos int := 0; r record;
begin
  select household_id into h from public.meal_plans where id = p_plan;
  if h is null or not private.can_write(h) then raise exception 'not_allowed'; end if;
  select id into sid from public.batch_cooking_sessions where meal_plan_id = p_plan;
  if sid is not null then return sid; end if;
  insert into public.batch_cooking_sessions (household_id, meal_plan_id, session_date)
    values (h, p_plan, p_date) returning id into sid;
  for r in
    select distinct on (rc.id) rc.id, rc.title, rc.freezable
    from public.meal_plan_entries e
    join public.recipes rc on rc.id = e.recipe_id
    where e.meal_plan_id = p_plan and e.status <> 'skipped'
      and private.recipe_usable(rc.id, h)
    order by rc.id
  loop
    insert into public.batch_cooking_tasks (session_id, household_id, recipe_id, title, position)
      values (sid, h, r.id, 'Cocinar ' || r.title, pos);
    pos := pos + 1;
    if r.freezable then
      insert into public.batch_cooking_tasks (session_id, household_id, recipe_id, title, position)
        values (sid, h, r.id, 'Porcionar y congelar ' || r.title, pos);
      pos := pos + 1;
    end if;
  end loop;
  return sid;
end $$;

revoke all on function public.batch_cooking_create(uuid, date) from public, anon;
grant execute on function public.batch_cooking_create(uuid, date) to authenticated;
