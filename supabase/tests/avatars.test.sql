begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com');

select is((select public from storage.buckets where id = 'avatars'), false, 'el bucket es privado');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatars',
  '00000000-0000-0000-0000-00000000000a/11111111-1111-1111-1111-111111111111.jpg') $$,
  'sube a su carpeta');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars',
  '00000000-0000-0000-0000-00000000000b/11111111-1111-1111-1111-111111111111.jpg') $$,
  '42501', null, 'no sube a carpeta ajena');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars',
  '00000000-0000-0000-0000-00000000000a/foto.svg') $$, '42501', null, 'solo nombres esperados');
select throws_ok($$ update profiles set avatar_path =
  '00000000-0000-0000-0000-00000000000b/11111111-1111-1111-1111-111111111111.jpg' $$,
  '23514', null, 'el perfil no apunta a fotos ajenas');
select lives_ok($$ update profiles set avatar_path =
  '00000000-0000-0000-0000-00000000000a/11111111-1111-1111-1111-111111111111.jpg' $$,
  'apunta a la suya');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is_empty($$ select 1 from storage.objects where bucket_id = 'avatars' $$,
  'sin hogar común no ve la foto');
reset role;
with h as (insert into households (name) values ('Casa') returning id)
insert into household_members (household_id, user_id, role)
select h.id, u.id, 'owner' from h, auth.users u where u.email in ('a@example.com', 'b@example.com');
set local role authenticated;
select isnt_empty($$ select 1 from storage.objects where bucket_id = 'avatars' $$,
  'con hogar común sí');

select * from finish();
rollback;
