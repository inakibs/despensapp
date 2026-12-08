-- Despensa del hogar: ubicaciones, lotes y movimientos.
-- Solo hogar (decisión 2026-12-08). Todo cambio de stock pasa por RPC, para que
-- la cantidad del lote y sus movimientos no se desincronicen.

create table public.pantry_locations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create unique index pantry_locations_name_idx
  on public.pantry_locations (household_id, lower(name));

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  catalog_product_id uuid references public.product_catalog(id) on delete set null,
  household_product_id uuid references public.household_products(id) on delete set null,
  category_id uuid references public.product_categories(id) on delete set null,
  name_snapshot text not null check (char_length(btrim(name_snapshot)) between 1 and 80),
  location_id uuid not null references public.pantry_locations(id) on delete restrict,
  quantity numeric not null check (quantity >= 0),
  unit text not null check (unit in ('ud','g','kg','ml','L','pack')),
  date_type text not null default 'unknown' check (date_type in ('expiry','best_before','unknown')),
  date_value date,
  status text not null default 'available'
    check (status in ('available','frozen','consumed','wasted','archived')),
  purchased_at date,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((date_type = 'unknown') = (date_value is null)),
  check (quantity > 0 or status in ('consumed','wasted','archived'))
);
create index pantry_items_household_idx on public.pantry_items (household_id, status);
create index pantry_items_location_idx on public.pantry_items (location_id);
create index pantry_items_catalog_idx on public.pantry_items (catalog_product_id);
create index pantry_items_hproduct_idx on public.pantry_items (household_product_id);
create index pantry_items_category_idx on public.pantry_items (category_id);
create index pantry_items_creator_idx on public.pantry_items (created_by);

create table public.pantry_movements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  pantry_item_id uuid not null references public.pantry_items(id) on delete cascade,
  movement_type text not null check (movement_type in ('in','consume','adjust','waste','transfer')),
  quantity_delta numeric not null,
  occurred_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  reason text check (char_length(reason) <= 80)
);
create index pantry_movements_item_idx on public.pantry_movements (pantry_item_id, occurred_at desc);
create index pantry_movements_household_idx on public.pantry_movements (household_id, occurred_at desc);
create index pantry_movements_creator_idx on public.pantry_movements (created_by);

alter table public.pantry_locations enable row level security;
alter table public.pantry_items enable row level security;
alter table public.pantry_movements enable row level security;
revoke all on public.pantry_locations, public.pantry_items, public.pantry_movements
  from anon, authenticated;
grant select on public.pantry_locations, public.pantry_items, public.pantry_movements
  to authenticated;
grant insert (household_id, name), update (name), delete on public.pantry_locations
  to authenticated;

create policy locations_select on public.pantry_locations for select to authenticated
  using (private.is_member(household_id));
create policy locations_insert on public.pantry_locations for insert to authenticated
  with check (private.can_write(household_id));
create policy locations_update on public.pantry_locations for update to authenticated
  using (private.can_write(household_id)) with check (private.can_write(household_id));
create policy locations_delete on public.pantry_locations for delete to authenticated
  using (private.can_write(household_id));
create policy items_select on public.pantry_items for select to authenticated
  using (private.is_member(household_id));
create policy movements_select on public.pantry_movements for select to authenticated
  using (private.is_member(household_id));

-- Ubicaciones iniciales. SECURITY DEFINER: el cliente no inserta al crear el hogar.
create function private.seed_pantry_locations() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.pantry_locations (household_id, name)
    values (new.id, 'Nevera'), (new.id, 'Congelador'), (new.id, 'Despensa');
  return null;
end $$;
create trigger households_pantry after insert on public.households
  for each row execute function private.seed_pantry_locations();
insert into public.pantry_locations (household_id, name)
  select h.id, n from public.households h, unnest(array['Nevera','Congelador','Despensa']) n;

-- Lote bloqueado para modificarlo, solo si quien llama puede escribir en su hogar.
create function private.lock_item(p_item uuid) returns public.pantry_items
language plpgsql security definer set search_path = '' as $$
declare it public.pantry_items;
begin
  select * into it from public.pantry_items where id = p_item for update;
  if not found or not private.can_write(it.household_id) then
    raise exception 'not_allowed';
  end if;
  return it;
end $$;

create function public.pantry_add(
  p_household uuid, p_name text, p_catalog uuid, p_hproduct uuid, p_category uuid,
  p_location uuid, p_quantity numeric, p_unit text, p_date_type text, p_date date,
  p_frozen boolean, p_purchased date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare iid uuid;
begin
  if auth.uid() is null or not private.can_write(p_household) then
    raise exception 'not_allowed';
  end if;
  if not exists (select 1 from public.pantry_locations
      where id = p_location and household_id = p_household) then
    raise exception 'invalid_location';
  end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'invalid_quantity'; end if;
  insert into public.pantry_items (household_id, catalog_product_id, household_product_id,
      category_id, name_snapshot, location_id, quantity, unit, date_type, date_value,
      status, purchased_at)
    values (p_household, p_catalog, p_hproduct, p_category, btrim(p_name), p_location,
      p_quantity, p_unit, p_date_type,
      case when p_date_type = 'unknown' then null else p_date end,
      case when p_frozen then 'frozen' else 'available' end, p_purchased)
    returning id into iid;
  insert into public.pantry_movements (household_id, pantry_item_id, movement_type, quantity_delta)
    values (p_household, iid, 'in', p_quantity);
  return iid;
end $$;

create function public.pantry_use(p_item uuid, p_quantity numeric, p_kind text, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare it public.pantry_items;
begin
  if p_kind not in ('consume','waste') then raise exception 'invalid_kind'; end if;
  it := private.lock_item(p_item);
  if it.status not in ('available','frozen') or p_quantity is null
     or p_quantity <= 0 or p_quantity > it.quantity then
    raise exception 'invalid_quantity';
  end if;
  update public.pantry_items set
    quantity = quantity - p_quantity,
    status = case when quantity - p_quantity = 0
      then case p_kind when 'waste' then 'wasted' else 'consumed' end else status end,
    updated_at = now()
    where id = p_item;
  insert into public.pantry_movements
      (household_id, pantry_item_id, movement_type, quantity_delta, reason)
    values (it.household_id, p_item, p_kind, -p_quantity, left(p_reason, 80));
end $$;

-- Congelar o descongelar no recalcula ninguna fecha.
create function public.pantry_set_frozen(p_item uuid, p_frozen boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare it public.pantry_items;
begin
  it := private.lock_item(p_item);
  if it.status not in ('available','frozen') then raise exception 'invalid_status'; end if;
  update public.pantry_items
    set status = case when p_frozen then 'frozen' else 'available' end, updated_at = now()
    where id = p_item;
  insert into public.pantry_movements
      (household_id, pantry_item_id, movement_type, quantity_delta, reason)
    values (it.household_id, p_item, 'adjust', 0, case when p_frozen then 'freeze' else 'thaw' end);
end $$;

create function public.pantry_move(p_item uuid, p_location uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare it public.pantry_items;
begin
  it := private.lock_item(p_item);
  if it.status not in ('available','frozen') or not exists (
      select 1 from public.pantry_locations
      where id = p_location and household_id = it.household_id) then
    raise exception 'invalid_location';
  end if;
  update public.pantry_items set location_id = p_location, updated_at = now()
    where id = p_item;
  insert into public.pantry_movements
      (household_id, pantry_item_id, movement_type, quantity_delta, reason)
    values (it.household_id, p_item, 'transfer', 0, null);
end $$;

revoke all on function private.seed_pantry_locations(), private.lock_item(uuid) from public;
revoke all on function public.pantry_add(uuid, text, uuid, uuid, uuid, uuid, numeric, text, text, date, boolean, date),
  public.pantry_use(uuid, numeric, text, text), public.pantry_set_frozen(uuid, boolean),
  public.pantry_move(uuid, uuid) from public, anon;
grant execute on function public.pantry_add(uuid, text, uuid, uuid, uuid, uuid, numeric, text, text, date, boolean, date),
  public.pantry_use(uuid, numeric, text, text), public.pantry_set_frozen(uuid, boolean),
  public.pantry_move(uuid, uuid) to authenticated;
