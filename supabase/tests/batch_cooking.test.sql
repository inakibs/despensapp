begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(11);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b','c']) x;
insert into households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Casa'),
  ('10000000-0000-0000-0000-000000000002', 'Otra');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'viewer'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');
insert into recipes (id, owner_user_id, household_id, visibility, title, freezable) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'household', 'Lentejas', true),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'household', 'Ensalada', false);
insert into meal_plans (id, household_id, name, start_date, end_date) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Semana',
   '2026-12-14', '2026-12-20');
insert into meal_plan_entries (meal_plan_id, household_id, recipe_id, title_snapshot, scheduled_date, meal_type)
select '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', r, t, d, 'lunch'
from (values ('20000000-0000-0000-0000-000000000001'::uuid, 'Lentejas', '2026-12-14'::date),
  ('20000000-0000-0000-0000-000000000001', 'Lentejas', '2026-12-16'),
  ('20000000-0000-0000-0000-000000000002', 'Ensalada', '2026-12-15')) v(r, t, d);
insert into pantry_items (household_id, name_snapshot, location_id, quantity, unit)
select household_id, 'Lentejas', id, 1, 'kg' from pantry_locations
  where name = 'Despensa' and household_id = '10000000-0000-0000-0000-000000000001';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select batch_cooking_create('30000000-0000-0000-0000-000000000001', '2026-12-20') $$,
  'crea la sesión desde el menú');
select is((select count(*) from batch_cooking_tasks)::int, 3,
  'una tarea por receta distinta y otra de congelado solo si es apta');
select is((select count(*) from batch_cooking_tasks where title = 'Porcionar y congelar Lentejas')::int, 1,
  'congela solo las aptas');
select lives_ok($$ select batch_cooking_create('30000000-0000-0000-0000-000000000001', '2026-12-21') $$,
  'repetir no falla');
select is((select count(*) from batch_cooking_sessions)::int, 1, 'es idempotente por plan');
select lives_ok($$ update batch_cooking_tasks set done = true, done_at = now() where position = 0 $$,
  'marca una tarea');
select is((select quantity from pantry_items limit 1), 1::numeric, 'preparar no consume stock');
select throws_ok($$ insert into batch_cooking_sessions (household_id, meal_plan_id, session_date)
  values ('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '2026-12-22') $$,
  '42501', null, 'las sesiones solo nacen por RPC');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select batch_cooking_create('30000000-0000-0000-0000-000000000001', '2026-12-20') $$,
  'P0001', 'not_allowed', 'un lector no crea sesiones');
select is((select count(*) from batch_cooking_tasks)::int, 3, 'el lector sí ve las tareas');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from batch_cooking_tasks)::int, 0, 'otro hogar no ve nada');

select * from finish();
rollback;
