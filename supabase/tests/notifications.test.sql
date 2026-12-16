begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(15);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
insert into households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Casa'),
  ('10000000-0000-0000-0000-000000000002', 'Otra');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');

set local role anon;
select throws_ok('select * from notifications', '42501', null, 'anon no lee avisos');
reset role;

-- La actividad la lanza a, que pide el aviso; b no.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select activity_start('10000000-0000-0000-0000-000000000001', 'Lavadora', '🧺', 30, true);
reset role;
update household_activities set expected_end_at = now() - interval '1 minute';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select activity_sync('10000000-0000-0000-0000-000000000001');
select is((select count(*) from notifications)::int, 1, 'el interesado recibe un aviso');
select is((select title from notifications), 'Actividad terminada', 'con texto genérico');
select activity_sync('10000000-0000-0000-0000-000000000001');
select is((select count(*) from notifications)::int, 1, 'sync repetido no duplica');
select throws_ok($$ insert into notifications (user_id, household_id, category, resource_type, title, dedupe_key)
  values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'tasks', 'x', 'x', 'k') $$,
  '42501', null, 'no hay INSERT directo');
select throws_ok($$ select private.notify('00000000-0000-0000-0000-00000000000a',
  '10000000-0000-0000-0000-000000000001', 'tasks', 'x', null, 't', null, 'z') $$,
  '42501', null, 'private.notify no se ejecuta desde el cliente');

select lives_ok($$ select notification_mark_read((select id from notifications)) $$, 'marca leído');
select isnt((select read_at from notifications), null, 'queda con fecha de lectura');
select lives_ok($$ select notification_preferences_save(true, false, true, true, true, '22:00', '08:00', 'Europe/Madrid') $$,
  'guarda preferencias');
select is((select activities from notification_preferences), false, 'las lee de vuelta');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from notifications)::int, 0, 'b no ve los avisos de a');
select is((select count(*) from notification_preferences)::int, 0, 'ni sus preferencias');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from notifications)::int, 0, 'otro hogar no ve nada');
reset role;

-- Con la categoría desactivada no se crea el aviso.
select private.notify('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001',
  'activities', 'activity', null, 'T', null, 'otro');
select is((select count(*) from notifications)::int, 1, 'respeta la preferencia de categoría');
-- Quien ya no es miembro no recibe avisos.
select private.notify('00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000001',
  'tasks', 'task', null, 'T', null, 'ajeno');
select is((select count(*) from notifications)::int, 1, 'no avisa a quien no es del hogar');

select * from finish();
rollback;
