-- Fase 6: recetas (privadas o del hogar) y menú semanal del hogar.
-- Solo quien creó la receta la edita. «Pública» exige moderación (docs/05): la receta
-- solo puede quedar en `publication = 'pending'`; no existe aprobación desde el cliente
-- ni acceso de administrador oculto.

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  visibility text not null default 'private' check (visibility in ('private','household','public')),
  publication text not null default 'none' check (publication in ('none','pending','approved','rejected')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (char_length(description) <= 1000),
  servings numeric not null default 4 check (servings > 0 and servings <= 100),
  prep_minutes int check (prep_minutes between 0 and 1440),
  cook_minutes int check (cook_minutes between 0 and 1440),
  difficulty text check (difficulty in ('easy','medium','hard')),
  freezable boolean not null default false,
  notes text check (char_length(notes) <= 2000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((visibility = 'household') = (household_id is not null)),
  check (publication <> 'approved' or visibility = 'public')
);
create index recipes_owner_idx on public.recipes (owner_user_id);
create index recipes_household_idx on public.recipes (household_id);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  catalog_product_id uuid references public.product_catalog(id) on delete set null,
  household_product_id uuid references public.household_products(id) on delete set null,
  ingredient_name text not null check (char_length(btrim(ingredient_name)) between 1 and 80),
  quantity numeric check (quantity > 0),
  unit text check (unit in ('ud','g','kg','ml','L','pack')),
  preparation_note text check (char_length(preparation_note) <= 120),
  sort_order int not null default 0,
  check ((quantity is null) = (unit is null))
);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id, sort_order);
create index recipe_ingredients_catalog_idx on public.recipe_ingredients (catalog_product_id);
create index recipe_ingredients_hproduct_idx on public.recipe_ingredients (household_product_id);

create table public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  step_number int not null check (step_number > 0),
  instruction text not null check (char_length(btrim(instruction)) between 1 and 1000)
);
create index recipe_steps_recipe_idx on public.recipe_steps (recipe_id, step_number);

create table public.recipe_tags (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  tag text not null check (tag = lower(btrim(tag)) and char_length(tag) between 1 and 30),
  primary key (recipe_id, tag)
);

create table public.recipe_favorites (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create index recipe_favorites_recipe_idx on public.recipe_favorites (recipe_id);

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  start_date date not null,
  end_date date not null,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 13),
  unique (id, household_id),
  unique (household_id, start_date)
);
create index meal_plans_creator_idx on public.meal_plans (created_by);

create table public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null,
  household_id uuid not null,
  recipe_id uuid references public.recipes(id) on delete set null,
  title_snapshot text not null check (char_length(btrim(title_snapshot)) between 1 and 120),
  scheduled_date date not null,
  meal_type text not null check (meal_type in ('breakfast','lunch','snack','dinner')),
  servings numeric not null default 4 check (servings > 0 and servings <= 100),
  notes text check (char_length(notes) <= 300),
  status text not null default 'planned' check (status in ('planned','done','skipped')),
  created_at timestamptz not null default now(),
  foreign key (meal_plan_id, household_id)
    references public.meal_plans (id, household_id) on delete cascade
);
create index meal_plan_entries_plan_idx on public.meal_plan_entries (meal_plan_id, scheduled_date);
create index meal_plan_entries_household_idx on public.meal_plan_entries (household_id);
create index meal_plan_entries_recipe_idx on public.meal_plan_entries (recipe_id);

-- Funciones auxiliares. SECURITY DEFINER para evitar recursión de RLS entre tablas;
-- search_path vacío y sin grants a anon (solo las usan las políticas).
create function private.can_see_recipe(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r where r.id = rid and (
      r.owner_user_id = auth.uid()
      or (r.visibility = 'household' and private.is_member(r.household_id))
      or (r.visibility = 'public' and r.publication = 'approved')));
$$;

create function private.owns_recipe(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recipes r
    where r.id = rid and r.owner_user_id = auth.uid());
$$;

-- Una receta es utilizable en el menú de un hogar si la ve quien llama y no es
-- de otro hogar (sin compartir implícito entre hogares).
create function private.recipe_usable(rid uuid, hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r where r.id = rid and r.archived_at is null and (
      (r.visibility = 'private' and r.owner_user_id = auth.uid())
      or (r.visibility = 'household' and r.household_id = hid)
      or (r.visibility = 'public' and r.publication = 'approved')));
$$;

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.recipe_tags enable row level security;
alter table public.recipe_favorites enable row level security;
alter table public.meal_plans enable row level security;
alter table public.meal_plan_entries enable row level security;
revoke all on public.recipes, public.recipe_ingredients, public.recipe_steps,
  public.recipe_tags, public.recipe_favorites, public.meal_plans, public.meal_plan_entries
  from anon, authenticated;
grant select on public.recipes, public.recipe_ingredients, public.recipe_steps,
  public.recipe_tags, public.recipe_favorites, public.meal_plans, public.meal_plan_entries
  to authenticated;
-- `publication` y `visibility = 'public'` no se escriben desde el cliente.
grant insert (household_id, visibility, title, description, servings, prep_minutes,
    cook_minutes, difficulty, freezable, notes),
  update (household_id, visibility, title, description, servings, prep_minutes,
    cook_minutes, difficulty, freezable, notes, archived_at, updated_at),
  delete on public.recipes to authenticated;
grant insert (recipe_id, catalog_product_id, household_product_id, ingredient_name, quantity,
    unit, preparation_note, sort_order),
  update (catalog_product_id, household_product_id, ingredient_name, quantity, unit,
    preparation_note, sort_order),
  delete on public.recipe_ingredients to authenticated;
grant insert (recipe_id, step_number, instruction), update (step_number, instruction), delete
  on public.recipe_steps to authenticated;
grant insert (recipe_id, tag), delete on public.recipe_tags to authenticated;
grant insert (recipe_id), delete on public.recipe_favorites to authenticated;
grant insert (household_id, name, start_date, end_date), update (name), delete
  on public.meal_plans to authenticated;
grant insert (meal_plan_id, household_id, recipe_id, title_snapshot, scheduled_date, meal_type,
    servings, notes),
  update (recipe_id, title_snapshot, scheduled_date, meal_type, servings, notes, status), delete
  on public.meal_plan_entries to authenticated;

create policy recipes_select on public.recipes for select to authenticated
  using (private.can_see_recipe(id));
create policy recipes_insert on public.recipes for insert to authenticated
  with check (owner_user_id = auth.uid() and visibility in ('private','household')
    and (household_id is null or private.can_write(household_id)));
create policy recipes_update on public.recipes for update to authenticated
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid() and visibility in ('private','household')
    and (household_id is null or private.can_write(household_id)));
create policy recipes_delete on public.recipes for delete to authenticated
  using (owner_user_id = auth.uid());

create policy ingredients_select on public.recipe_ingredients for select to authenticated
  using (private.can_see_recipe(recipe_id));
create policy ingredients_write on public.recipe_ingredients for all to authenticated
  using (private.owns_recipe(recipe_id)) with check (private.owns_recipe(recipe_id));
create policy steps_select on public.recipe_steps for select to authenticated
  using (private.can_see_recipe(recipe_id));
create policy steps_write on public.recipe_steps for all to authenticated
  using (private.owns_recipe(recipe_id)) with check (private.owns_recipe(recipe_id));
create policy tags_select on public.recipe_tags for select to authenticated
  using (private.can_see_recipe(recipe_id));
create policy tags_write on public.recipe_tags for all to authenticated
  using (private.owns_recipe(recipe_id)) with check (private.owns_recipe(recipe_id));

create policy favorites_select on public.recipe_favorites for select to authenticated
  using (user_id = auth.uid());
create policy favorites_insert on public.recipe_favorites for insert to authenticated
  with check (user_id = auth.uid() and private.can_see_recipe(recipe_id));
create policy favorites_delete on public.recipe_favorites for delete to authenticated
  using (user_id = auth.uid());

create policy plans_select on public.meal_plans for select to authenticated
  using (private.is_member(household_id));
create policy plans_insert on public.meal_plans for insert to authenticated
  with check (private.can_write(household_id));
create policy plans_update on public.meal_plans for update to authenticated
  using (private.can_write(household_id)) with check (private.can_write(household_id));
create policy plans_delete on public.meal_plans for delete to authenticated
  using (private.can_write(household_id));

create policy entries_select on public.meal_plan_entries for select to authenticated
  using (private.is_member(household_id));
create policy entries_insert on public.meal_plan_entries for insert to authenticated
  with check (private.can_write(household_id)
    and (recipe_id is null or private.recipe_usable(recipe_id, household_id)));
create policy entries_update on public.meal_plan_entries for update to authenticated
  using (private.can_write(household_id))
  with check (private.can_write(household_id)
    and (recipe_id is null or private.recipe_usable(recipe_id, household_id)));
create policy entries_delete on public.meal_plan_entries for delete to authenticated
  using (private.can_write(household_id));

-- Proponer / retirar de la biblioteca pública. Solo deja la receta en revisión.
create function public.recipe_set_publication(p_recipe uuid, p_propose boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.recipes;
begin
  select * into r from public.recipes where id = p_recipe and owner_user_id = auth.uid() for update;
  if not found then raise exception 'not_allowed'; end if;
  if p_propose then
    if r.publication in ('pending','approved') then raise exception 'invalid_status'; end if;
    update public.recipes set publication = 'pending', updated_at = now() where id = p_recipe;
  else
    update public.recipes set publication = 'none',
      visibility = case when visibility = 'public' then 'private' else visibility end,
      updated_at = now() where id = p_recipe;
  end if;
end $$;

-- Ingredientes del menú agrupados. Las cantidades salen en unidad base (g, ml, ud, pack):
-- kg→g y L→ml. `pantry_quantity` es una pista de posible stock, no descuenta nada.
create function public.plan_shopping(p_plan uuid)
returns table (
  name text, unit text, quantity numeric,
  catalog_product_id uuid, household_product_id uuid,
  sources text[], pantry_quantity numeric)
language plpgsql stable security definer set search_path = '' as $$
declare h uuid;
begin
  select household_id into h from public.meal_plans where id = p_plan;
  if h is null or not private.is_member(h) then raise exception 'not_allowed'; end if;
  return query
  with lines as (
    select i.catalog_product_id cp, i.household_product_id hp, i.ingredient_name nm,
      case i.unit when 'kg' then 'g' when 'L' then 'ml' else i.unit end u,
      coalesce(i.quantity * case when i.unit in ('kg','L') then 1000 else 1 end, 0)
        * e.servings / r.servings q,
      r.title
    from public.meal_plan_entries e
    join public.recipes r on r.id = e.recipe_id
    join public.recipe_ingredients i on i.recipe_id = r.id
    where e.meal_plan_id = p_plan and e.status <> 'skipped'),
  grouped as (
    select min(nm) nm, u, sum(q) q, cp, hp, array_agg(distinct title order by title) srcs
    from lines
    group by coalesce(cp::text, hp::text, lower(btrim(nm))), u, cp, hp)
  select g.nm, g.u, round(g.q, 2), g.cp, g.hp, g.srcs,
    (select round(sum(p.quantity * case when p.unit in ('kg','L') then 1000 else 1 end), 2)
       from public.pantry_items p
       where p.household_id = h and p.status in ('available','frozen')
         and case p.unit when 'kg' then 'g' when 'L' then 'ml' else p.unit end = g.u
         and ((g.cp is not null and p.catalog_product_id = g.cp)
           or (g.hp is not null and p.household_product_id = g.hp)
           or lower(p.name_snapshot) = lower(btrim(g.nm))))
  from grouped g
  order by g.nm;
end $$;

revoke all on function private.can_see_recipe(uuid), private.owns_recipe(uuid),
  private.recipe_usable(uuid, uuid) from public, anon;
grant execute on function private.can_see_recipe(uuid), private.owns_recipe(uuid),
  private.recipe_usable(uuid, uuid) to authenticated;
revoke all on function public.recipe_set_publication(uuid, boolean), public.plan_shopping(uuid)
  from public, anon;
grant execute on function public.recipe_set_publication(uuid, boolean),
  public.plan_shopping(uuid) to authenticated;
