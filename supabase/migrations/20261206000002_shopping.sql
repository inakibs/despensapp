-- 0007_shopping: una lista por espacio (personal u hogar)
create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid unique references public.households(id) on delete cascade,
  owner_user_id uuid unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(household_id, owner_user_id) = 1)
);

create table public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.shopping_lists(id) on delete cascade,
  catalog_product_id uuid references public.product_catalog(id) on delete set null,
  category_id uuid references public.product_categories(id) on delete set null,
  name_snapshot text not null check (char_length(btrim(name_snapshot)) between 1 and 80),
  note text check (char_length(note) <= 80),
  status text not null default 'pending' check (status in ('pending','purchased')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  purchased_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index shopping_items_name_idx
  on public.shopping_list_items (list_id, lower(name_snapshot));
create index shopping_items_catalog_idx on public.shopping_list_items (catalog_product_id);
create index shopping_items_category_idx on public.shopping_list_items (category_id);
create index shopping_items_creator_idx on public.shopping_list_items (created_by);

-- SECURITY DEFINER: responde solo sobre auth.uid()
create function private.can_use_list(lid uuid, writing boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shopping_lists l
    where l.id = lid and (
      l.owner_user_id = (select auth.uid())
      or case when writing then private.can_write(l.household_id)
              else private.is_member(l.household_id) end))
$$;
revoke all on function private.can_use_list(uuid, boolean) from public;
grant execute on function private.can_use_list(uuid, boolean) to authenticated;

alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;
revoke all on public.shopping_lists, public.shopping_list_items from anon, authenticated;
grant select on public.shopping_lists to authenticated;
grant select, delete on public.shopping_list_items to authenticated;
grant insert (list_id, catalog_product_id, category_id, name_snapshot, note)
  on public.shopping_list_items to authenticated;
grant update (status, note) on public.shopping_list_items to authenticated;

create policy lists_select on public.shopping_lists for select to authenticated
  using (owner_user_id = (select auth.uid()) or private.is_member(household_id));
create policy items_select on public.shopping_list_items for select to authenticated
  using (private.can_use_list(list_id, false));
create policy items_insert on public.shopping_list_items for insert to authenticated
  with check (private.can_use_list(list_id, true));
create policy items_update on public.shopping_list_items for update to authenticated
  using (private.can_use_list(list_id, true))
  with check (private.can_use_list(list_id, true));
create policy items_delete on public.shopping_list_items for delete to authenticated
  using (private.can_use_list(list_id, true));

create function private.stamp_purchase() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.purchased_at := case when new.status = 'purchased' then now() end;
  new.updated_at := now();
  return new;
end $$;
create trigger shopping_items_stamp before update on public.shopping_list_items
  for each row execute function private.stamp_purchase();

-- La lista nace con su espacio. SECURITY DEFINER: el cliente no puede crear listas.
create function private.create_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'households' then
    insert into public.shopping_lists (household_id) values (new.id);
  else
    insert into public.shopping_lists (owner_user_id) values (new.id);
  end if;
  return null;
end $$;
create trigger households_list after insert on public.households
  for each row execute function private.create_list();
create trigger profiles_list after insert on public.profiles
  for each row execute function private.create_list();

insert into public.shopping_lists (household_id) select id from public.households;
insert into public.shopping_lists (owner_user_id) select id from public.profiles;
