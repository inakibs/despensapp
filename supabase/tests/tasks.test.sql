begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(17);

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
select throws_ok('select * from household_tasks', '42501', null, 'anon no lee tareas');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select task_create('10000000-0000-0000-0000-000000000001', 'Basura', null, 'normal',
  current_date, 'daily', 1, array['00000000-0000-0000-0000-00000000000a']::uuid[]) $$, 'crea una tarea');
select is((select count(*) from task_occurrences where status = 'pending')::int, 1, 'con su primera ocurrencia');
select is((select count(*) from task_assignments)::int, 1, 'y su asignación');
select throws_ok($$ select task_create('10000000-0000-0000-0000-000000000001', 'X', null, 'normal',
  current_date, 'none', 1, array['00000000-0000-0000-0000-00000000000c']::uuid[]) $$,
  'P0001', 'invalid_assignee', 'no asigna a quien no es del hogar');
select throws_ok($$ insert into household_tasks (household_id, title)
  values ('10000000-0000-0000-0000-000000000001', 'directa') $$, '42501', null, 'no hay INSERT directo');

select lives_ok($$ select task_close((select id from task_occurrences where status = 'pending'), 'done') $$,
  'completa la ocurrencia');
select is((select count(*) from task_occurrences where status = 'pending')::int, 1, 'crea la siguiente');
select cmp_ok((select due_date from task_occurrences where status = 'pending'), '>', current_date,
  'siguiente fecha posterior a la actual');
select is((select completed_by from task_occurrences where status = 'done'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'registra quién la completó');
select throws_ok($$ select task_close((select id from task_occurrences where status = 'done'), 'done') $$,
  'P0001', 'invalid_status', 'no se cierra dos veces');

select lives_ok($$ select task_reschedule((select id from task_occurrences where status = 'pending'), current_date + 10) $$,
  'reprograma');
select lives_ok($$ select task_archive((select id from household_tasks limit 1)) $$, 'archiva la tarea');
select is((select count(*) from task_occurrences where status = 'pending')::int, 0, 'sin ocurrencias pendientes');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from household_tasks)::int, 1, 'el lector ve las tareas');
select throws_ok($$ select task_create('10000000-0000-0000-0000-000000000001', 'Y', null, 'normal',
  current_date, 'none', 1, '{}') $$, 'P0001', 'not_allowed', 'el lector no crea');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from household_tasks)::int, 0, 'otro hogar no ve nada');

select * from finish();
rollback;
