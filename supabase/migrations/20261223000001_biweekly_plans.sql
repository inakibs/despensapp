-- Menú quincenal: un plan puede cubrir 14 días (la base de datos ya lo admitía).
-- La lista de la compra puede acotarse a un rango, y se puede copiar la semana 1 a la 2.

drop function public.plan_shopping(uuid);
create function public.plan_shopping(p_plan uuid, p_from date default null, p_to date default null)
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
    where e.meal_plan_id = p_plan and e.status <> 'skipped'
      and (p_from is null or e.scheduled_date >= p_from)
      and (p_to is null or e.scheduled_date <= p_to)),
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

revoke all on function public.plan_shopping(uuid, date, date) from public, anon;
grant execute on function public.plan_shopping(uuid, date, date) to authenticated;

-- Amplía un plan semanal a 14 días sin tocar sus comidas.
create function public.plan_extend(p_plan uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.meal_plans;
begin
  select * into p from public.meal_plans where id = p_plan for update;
  if not found or not private.can_write(p.household_id) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.meal_plans o where o.household_id = p.household_id and o.id <> p.id
    and o.start_date <= p.start_date + 13 and o.end_date >= p.start_date) then
    raise exception 'plan_overlap';
  end if;
  update public.meal_plans set end_date = start_date + 13 where id = p.id and end_date < start_date + 13;
end $$;

-- Copia las comidas de la semana 1 a la semana 2 (+7 días). Devuelve cuántas copió.
create function public.plan_copy_week(p_plan uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare p public.meal_plans; n int;
begin
  select * into p from public.meal_plans where id = p_plan for update;
  if not found or not private.can_write(p.household_id) then raise exception 'not_allowed'; end if;
  if p.end_date < p.start_date + 13 then raise exception 'plan_too_short'; end if;
  insert into public.meal_plan_entries
    (meal_plan_id, household_id, recipe_id, title_snapshot, scheduled_date, meal_type, servings, notes)
  select e.meal_plan_id, e.household_id,
    case when e.recipe_id is not null and private.recipe_usable(e.recipe_id, e.household_id) then e.recipe_id end,
    e.title_snapshot, e.scheduled_date + 7, e.meal_type, e.servings, e.notes
  from public.meal_plan_entries e
  where e.meal_plan_id = p.id and e.scheduled_date between p.start_date and p.start_date + 6;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.plan_extend(uuid), public.plan_copy_week(uuid) from public, anon;
grant execute on function public.plan_extend(uuid), public.plan_copy_week(uuid) to authenticated;
