begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(13);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
insert into households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Casa'),
  ('10000000-0000-0000-0000-000000000002', 'Otra');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'viewer'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');

set local role anon;
select throws_ok('select * from household_activities', '42501', null, 'anon no lee actividades');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select activity_start('10000000-0000-0000-0000-000000000001', 'Lavadora', '🧺', 90, true) $$, 'inicia una actividad');
select is((select count(*) from activity_watchers)::int, 1, 'guarda al interesado');
select cmp_ok((select expected_end_at from household_activities), '>', now() + interval '89 minutes',
  'el servidor calcula el fin');
select throws_ok($$ select activity_start('10000000-0000-0000-0000-000000000001', 'X', null, 0, false) $$,
  'P0001', 'invalid_duration', 'duración inválida');
select throws_ok($$ insert into household_activities (household_id, title, duration_minutes, expected_end_at)
  values ('10000000-0000-0000-0000-000000000001', 'directa', 5, now()) $$, '42501', null, 'no hay INSERT directo');

select lives_ok($$ select activity_sync('10000000-0000-0000-0000-000000000001') $$, 'sync no cierra las vigentes');
select is((select status from household_activities), 'running', 'sigue en marcha');
reset role;
update household_activities set expected_end_at = now() - interval '1 minute';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select activity_sync('10000000-0000-0000-0000-000000000001');
select is((select status from household_activities), 'finished', 'sync cierra las vencidas');
select throws_ok($$ select activity_close((select id from household_activities), 'cancel') $$,
  'P0001', 'invalid_status', 'no se cierra dos veces');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select activity_start('10000000-0000-0000-0000-000000000001', 'Y', null, 10, false) $$,
  'P0001', 'not_allowed', 'el lector no inicia');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from household_activities)::int, 0, 'otro hogar no ve nada');
select throws_ok($$ select activity_sync('10000000-0000-0000-0000-000000000001') $$,
  'P0001', 'not_allowed', 'ni sincroniza hogares ajenos');

select * from finish();
rollback;
