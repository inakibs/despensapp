begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"display_name":"  Ane  "}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com',
     jsonb_build_object('display_name', repeat('x', 200))),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.com', '{"display_name":"   "}');

select is((select display_name from profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Ane', 'el alta crea el perfil con el nombre recortado');
select is((select char_length(display_name) from profiles where id = '00000000-0000-0000-0000-00000000000b'),
  80, 'un nombre largo no impide el alta');
select is((select display_name from profiles where id = '00000000-0000-0000-0000-00000000000c'),
  null, 'un nombre en blanco queda vacío');

set local role anon;
select throws_ok('select * from profiles', '42501', null, 'anon no puede leer');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select results_eq('select id from profiles',
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid) $$, 'solo ve su perfil');
select lives_ok($$ update profiles set display_name = 'Nueva' where id = auth.uid() $$,
  'actualiza su perfil');
select is_empty(
  $$ update profiles set display_name = 'intruso'
     where id = '00000000-0000-0000-0000-00000000000b' returning id $$,
  'no actualiza perfiles ajenos');
select throws_ok($$ update profiles set id = gen_random_uuid() $$, '42501', null,
  'no puede cambiar el id');
select throws_ok($$ update profiles set created_at = now() $$, '42501', null,
  'no puede cambiar la fecha de alta');
select throws_ok($$ insert into profiles (id) values (gen_random_uuid()) $$, '42501', null,
  'no puede insertar');
select throws_ok('delete from profiles', '42501', null, 'no puede borrar');
select throws_ok('select private.handle_new_user()', '42501', null,
  'no puede invocar la función de alta');
reset role;

select is((select display_name from profiles where id = '00000000-0000-0000-0000-00000000000b'),
  repeat('x', 80), 'el perfil ajeno sigue intacto');

select * from finish();
rollback;
