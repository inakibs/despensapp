-- 0002_profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 80),
  avatar_path text check (char_length(avatar_path) <= 300),
  locale text not null default 'es-ES' check (char_length(locale) <= 35),
  timezone text not null default 'Europe/Madrid' check (char_length(timezone) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, avatar_path, locale, timezone)
  on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
-- Sin INSERT ni DELETE desde el cliente

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- SECURITY DEFINER: el alta en auth.users no puede escribir aquí de otro modo
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- raw_user_meta_data lo controla el usuario: solo se usa como texto visible
  insert into public.profiles (id, display_name)
  values (new.id,
    nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'display_name'), 80)), ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();
