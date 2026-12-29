-- Fase 9: biblioteca pública de recetas.
-- Publicación directa (sin revisión previa) de una COPIA de la receta; la original no cambia.
-- Reportes: con 3 personas distintas la receta se oculta hasta que un moderador la revisa.
-- El moderador (`platform_moderators`) solo ve recetas públicas reportadas: ningún acceso
-- a recetas privadas ni a datos de hogares.

alter table public.recipes drop constraint recipes_publication_check;
alter table public.recipes add constraint recipes_publication_check
  check (publication in ('none','pending','approved','rejected','hidden'));

alter table public.recipes
  add column published_from uuid references public.recipes(id) on delete set null,
  add column public_author text check (char_length(btrim(public_author)) between 1 and 30),
  add column published_at timestamptz,
  add column copy_count int not null default 0 check (copy_count >= 0),
  add check (visibility <> 'public' or public_author is not null),
  add check (publication <> 'hidden' or visibility = 'public');
create index recipes_published_from_idx on public.recipes (published_from);
-- Una sola copia pública activa por receta de origen.
create unique index recipes_one_public_copy on public.recipes (published_from)
  where visibility = 'public';
create index recipes_library_idx on public.recipes (published_at desc)
  where visibility = 'public' and publication = 'approved';

create table public.platform_moderators (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_moderators enable row level security;
revoke all on public.platform_moderators from anon, authenticated;

create table public.recipe_reports (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam','offensive','copyright','wrong')),
  detail text check (char_length(detail) <= 300),
  status text not null default 'open' check (status in ('open','archived')),
  created_at timestamptz not null default now()
);
create unique index recipe_reports_one_open on public.recipe_reports (recipe_id, reporter_id)
  where status = 'open';
create index recipe_reports_reporter_idx on public.recipe_reports (reporter_id, created_at);
alter table public.recipe_reports enable row level security;
revoke all on public.recipe_reports from anon, authenticated;

create table public.moderation_log (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid references public.recipes(id) on delete set null,
  moderator_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in ('restore','remove')),
  created_at timestamptz not null default now()
);
create index moderation_log_recipe_idx on public.moderation_log (recipe_id);
create index moderation_log_moderator_idx on public.moderation_log (moderator_id);
alter table public.moderation_log enable row level security;
revoke all on public.moderation_log from anon, authenticated;

create function private.is_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_moderators m where m.user_id = auth.uid());
$$;
revoke all on function private.is_moderator() from public, anon, authenticated;

-- Sustituye al flujo anterior de «proponer»: ya no hay cola de revisión previa.
update public.recipes set publication = 'none' where publication = 'pending';
drop function public.recipe_set_publication(uuid, boolean);

-- Publica una copia de la receta (sin notas privadas). Máx. 5 publicaciones al día.
create function public.recipe_publish(p_recipe uuid, p_author text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.recipes; new_id uuid; author text := btrim(p_author);
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if author is null or char_length(author) not between 1 and 30 then
    raise exception 'invalid_author';
  end if;
  select * into r from public.recipes
    where id = p_recipe and owner_user_id = auth.uid() and archived_at is null
      and visibility <> 'public' for update;
  if not found then raise exception 'not_allowed'; end if;
  if not exists (select 1 from public.recipe_ingredients where recipe_id = p_recipe)
     or not exists (select 1 from public.recipe_steps where recipe_id = p_recipe) then
    raise exception 'incomplete_recipe';
  end if;
  if exists (select 1 from public.recipes where published_from = p_recipe and visibility = 'public') then
    raise exception 'already_published';
  end if;
  if (select count(*) from public.recipes
        where owner_user_id = auth.uid() and visibility = 'public'
          and published_at > now() - interval '1 day') >= 5 then
    raise exception 'rate_limited';
  end if;
  insert into public.recipes (owner_user_id, household_id, visibility, publication, title, description,
      servings, prep_minutes, cook_minutes, difficulty, freezable, published_from, public_author, published_at)
    values (auth.uid(), null, 'public', 'approved', r.title, r.description, r.servings, r.prep_minutes,
      r.cook_minutes, r.difficulty, r.freezable, r.id, author, now())
    returning id into new_id;
  insert into public.recipe_ingredients (recipe_id, catalog_product_id, ingredient_name, quantity, unit,
      preparation_note, sort_order)
    select new_id, catalog_product_id, ingredient_name, quantity, unit, preparation_note, sort_order
    from public.recipe_ingredients where recipe_id = p_recipe;
  insert into public.recipe_steps (recipe_id, step_number, instruction)
    select new_id, step_number, instruction from public.recipe_steps where recipe_id = p_recipe;
  insert into public.recipe_tags (recipe_id, tag)
    select new_id, tag from public.recipe_tags where recipe_id = p_recipe;
  return new_id;
end $$;

-- Retira la copia pública (la borra). Las copias que otras personas guardaron no se tocan.
create function public.recipe_unpublish(p_recipe uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.recipes
    where id = p_recipe and owner_user_id = auth.uid() and visibility = 'public';
  if not found then raise exception 'not_allowed'; end if;
end $$;

-- Guarda una copia de una receta pública en un hogar. Los productos propios de otro hogar no se copian.
create function public.recipe_save_copy(p_recipe uuid, p_household uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.recipes; new_id uuid;
begin
  if auth.uid() is null or not private.can_write(p_household) then raise exception 'not_allowed'; end if;
  select * into r from public.recipes
    where id = p_recipe and visibility = 'public' and publication = 'approved';
  if not found then raise exception 'not_found'; end if;
  insert into public.recipes (owner_user_id, household_id, visibility, title, description, servings,
      prep_minutes, cook_minutes, difficulty, freezable)
    values (auth.uid(), p_household, 'household', r.title, r.description, r.servings, r.prep_minutes,
      r.cook_minutes, r.difficulty, r.freezable)
    returning id into new_id;
  insert into public.recipe_ingredients (recipe_id, catalog_product_id, ingredient_name, quantity, unit,
      preparation_note, sort_order)
    select new_id, catalog_product_id, ingredient_name, quantity, unit, preparation_note, sort_order
    from public.recipe_ingredients where recipe_id = p_recipe;
  insert into public.recipe_steps (recipe_id, step_number, instruction)
    select new_id, step_number, instruction from public.recipe_steps where recipe_id = p_recipe;
  insert into public.recipe_tags (recipe_id, tag)
    select new_id, tag from public.recipe_tags where recipe_id = p_recipe;
  update public.recipes set copy_count = copy_count + 1 where id = p_recipe;
  return new_id;
end $$;

-- Reporta una receta pública de otra persona. A los 3 reportes de personas distintas se oculta.
create function public.recipe_report(p_recipe uuid, p_reason text, p_detail text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare r public.recipes;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  select * into r from public.recipes
    where id = p_recipe and visibility = 'public' and publication = 'approved' for update;
  if not found then raise exception 'not_found'; end if;
  if r.owner_user_id = auth.uid() then raise exception 'own_recipe'; end if;
  if (select count(*) from public.recipe_reports
        where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  begin
    insert into public.recipe_reports (recipe_id, reporter_id, reason, detail)
      values (p_recipe, auth.uid(), p_reason, nullif(btrim(p_detail), ''));
  exception when unique_violation then
    raise exception 'already_reported';
  end;
  if (select count(*) from public.recipe_reports where recipe_id = p_recipe and status = 'open') >= 3 then
    update public.recipes set publication = 'hidden', updated_at = now() where id = p_recipe;
  end if;
end $$;

-- Cola de moderación: solo recetas públicas con reportes abiertos.
create function public.moderation_queue()
returns table (recipe_id uuid, title text, description text, author text, publication text,
  report_count int, reasons jsonb, ingredients jsonb, steps jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'not_allowed'; end if;
  return query
  select r.id, r.title, r.description, r.public_author, r.publication,
    (select count(*)::int from public.recipe_reports x where x.recipe_id = r.id and x.status = 'open'),
    (select coalesce(jsonb_object_agg(reason, n), '{}') from (
       select x.reason, count(*)::int n from public.recipe_reports x
       where x.recipe_id = r.id and x.status = 'open' group by x.reason) q),
    (select coalesce(jsonb_agg(i.ingredient_name order by i.sort_order), '[]')
       from public.recipe_ingredients i where i.recipe_id = r.id),
    (select coalesce(jsonb_agg(s.instruction order by s.step_number), '[]')
       from public.recipe_steps s where s.recipe_id = r.id)
  from public.recipes r
  where r.visibility = 'public'
    and exists (select 1 from public.recipe_reports x where x.recipe_id = r.id and x.status = 'open')
  order by r.published_at desc;
end $$;

-- Restaura (vuelve a la biblioteca) o retira (queda privada para su autora). Queda registrado.
create function public.moderation_resolve(p_recipe uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'not_allowed'; end if;
  if p_action not in ('restore','remove') then raise exception 'invalid_action'; end if;
  perform 1 from public.recipes where id = p_recipe and visibility = 'public' for update;
  if not found then raise exception 'not_found'; end if;
  if p_action = 'restore' then
    update public.recipes set publication = 'approved', updated_at = now() where id = p_recipe;
  else
    update public.recipes set publication = 'rejected', visibility = 'private',
      household_id = null, published_from = null, updated_at = now() where id = p_recipe;
  end if;
  update public.recipe_reports set status = 'archived' where recipe_id = p_recipe and status = 'open';
  insert into public.moderation_log (recipe_id, moderator_id, action)
    values (p_recipe, auth.uid(), p_action);
end $$;

-- ¿Soy moderador? Solo para mostrar u ocultar el acceso en la interfaz.
create function public.is_platform_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_moderator();
$$;

revoke all on function public.recipe_publish(uuid, text), public.recipe_unpublish(uuid),
  public.recipe_save_copy(uuid, uuid), public.recipe_report(uuid, text, text),
  public.moderation_queue(), public.moderation_resolve(uuid, text), public.is_platform_moderator()
  from public, anon;
grant execute on function public.recipe_publish(uuid, text), public.recipe_unpublish(uuid),
  public.recipe_save_copy(uuid, uuid), public.recipe_report(uuid, text, text),
  public.moderation_queue(), public.moderation_resolve(uuid, text), public.is_platform_moderator()
  to authenticated;
