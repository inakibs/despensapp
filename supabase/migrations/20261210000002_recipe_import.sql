-- Importación de recetas desde documentos: cucharadas como unidad y límite diario de uso.

alter table public.recipe_ingredients drop constraint recipe_ingredients_unit_check;
alter table public.recipe_ingredients add constraint recipe_ingredients_unit_check
  check (unit in ('ud','g','kg','ml','L','pack','cda','cdta'));

create function private.unit_base(u text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case u when 'kg' then 'g' when 'L' then 'ml' when 'cda' then 'ml' when 'cdta' then 'ml' else u end
$$;
create function private.unit_factor(u text) returns numeric
language sql immutable parallel safe set search_path = '' as $$
  select case u when 'kg' then 1000 when 'L' then 1000 when 'cda' then 15 when 'cdta' then 5 else 1 end
$$;

create or replace function public.plan_shopping(p_plan uuid)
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
      private.unit_base(i.unit) u,
      coalesce(i.quantity * private.unit_factor(i.unit), 0) * e.servings / r.servings q,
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
    (select round(sum(p.quantity * private.unit_factor(p.unit)), 2)
       from public.pantry_items p
       where p.household_id = h and p.status in ('available','frozen')
         and private.unit_base(p.unit) = g.u
         and ((g.cp is not null and p.catalog_product_id = g.cp)
           or (g.hp is not null and p.household_product_id = g.hp)
           or lower(p.name_snapshot) = lower(btrim(g.nm))))
  from grouped g
  order by g.nm;
end $$;

-- Un registro por importación. La función de servidor lo inserta con el JWT de la
-- persona y cuenta los del último día para limitar el coste.
create table public.recipe_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index recipe_imports_user_idx on public.recipe_imports (user_id, created_at desc);
alter table public.recipe_imports enable row level security;
revoke all on public.recipe_imports from anon, authenticated;
grant select on public.recipe_imports to authenticated;
grant insert (user_id) on public.recipe_imports to authenticated;
create policy imports_select on public.recipe_imports for select to authenticated
  using (user_id = auth.uid());
create policy imports_insert on public.recipe_imports for insert to authenticated
  with check (user_id = auth.uid());
