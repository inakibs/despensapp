-- 0005_avatars: fotos de perfil en un bucket privado
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg']);

-- Un perfil solo puede apuntar a un archivo de su propia carpeta
alter table public.profiles add constraint profiles_avatar_path_own
  check (avatar_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$'));

-- Se ve la foto de quien se ve el perfil: la RLS de profiles decide
create policy avatars_select on storage.objects
  for select to authenticated using (
    bucket_id = 'avatars' and exists (
      select 1 from public.profiles p
      where p.id::text = (storage.foldername(objects.name))[1]));
create policy avatars_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars'
    and objects.name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.jpg$'));
create policy avatars_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars'
    and (storage.foldername(objects.name))[1] = (select auth.uid())::text);
