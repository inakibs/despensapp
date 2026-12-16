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
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');

-- Tarea de hoy asignada a a, tarea de hoy sin asignar y tarea futura.
insert into household_tasks (id, household_id, title) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Basura'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Limpiar'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'Futura');
insert into task_assignments (task_id, household_id, user_id) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a');
insert into task_occurrences (task_id, household_id, due_date) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', current_date),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', current_date - 1),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', current_date + 10);

-- Mascota con cita mañana y recordatorio de hoy.
insert into pets (id, household_id, name, species) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Toby', 'dog');
insert into pet_appointments (pet_id, household_id, reason, starts_at) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Vacuna', now() + interval '5 hours'),
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Lejana', now() + interval '5 days');
insert into pet_reminders (pet_id, household_id, title, due_date) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Pipeta', current_date);

-- Despensa: dos productos que caducan pronto y uno lejano.
select set_config('t.loc', (select id::text from pantry_locations
  where household_id = '10000000-0000-0000-0000-000000000001' limit 1), false);
insert into pantry_items (household_id, name_snapshot, location_id, quantity, unit, date_type, date_value) values
  ('10000000-0000-0000-0000-000000000001', 'Leche', current_setting('t.loc')::uuid, 1, 'L', 'expiry', current_date + 1),
  ('10000000-0000-0000-0000-000000000001', 'Yogur', current_setting('t.loc')::uuid, 4, 'ud', 'best_before', current_date - 2),
  ('10000000-0000-0000-0000-000000000001', 'Arroz', current_setting('t.loc')::uuid, 1, 'kg', 'best_before', current_date + 200);

-- Actividad vencida con interesado b.
insert into household_activities (id, household_id, title, duration_minutes, expected_end_at, started_by) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Lavadora', 30, now() - interval '1 minute', '00000000-0000-0000-0000-00000000000a');
insert into activity_watchers (activity_id, household_id, user_id) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok('select private.generate_notifications()', '42501', null, 'un cliente no puede generar avisos');
reset role;

select private.generate_notifications();
select is((select status from household_activities), 'finished', 'cierra la actividad vencida sin app abierta');
select is((select count(*) from notifications where category = 'activities' and user_id = '00000000-0000-0000-0000-00000000000b')::int, 1, 'avisa al interesado');
select is((select count(*) from notifications where category = 'tasks' and user_id = '00000000-0000-0000-0000-00000000000b')::int, 1,
  'b solo recibe la tarea sin asignar (la asignada es de a)');
select is((select count(*) from notifications where category = 'tasks' and user_id = '00000000-0000-0000-0000-00000000000a')::int, 2,
  'a recibe la suya y la sin asignar; la futura no avisa');
select is((select count(*) from notifications where category = 'pets' and title = 'Cita de mascota próxima')::int, 2, 'cita en 24 h avisa a todo el hogar (la lejana no)');
select is((select count(*) from notifications where title = 'Recordatorio de mascota')::int, 2, 'recordatorio de hoy a todo el hogar');
select is((select body from notifications where category = 'pantry' and user_id = '00000000-0000-0000-0000-00000000000a'), '2 productos', 'resumen de caducidades');
select is((select count(*) from notifications where user_id = '00000000-0000-0000-0000-00000000000c')::int, 0, 'otro hogar no recibe avisos ajenos');

select private.generate_notifications();
select is((select count(*) from notifications)::int, 10, 'repetir no duplica avisos');

insert into notification_preferences (user_id, tasks) values ('00000000-0000-0000-0000-00000000000b', false);
insert into household_tasks (id, household_id, title)
  values ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', 'Nueva');
insert into task_occurrences (task_id, household_id, due_date)
  values ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', current_date);
select private.generate_notifications();
select is((select count(*) from notifications where user_id = '00000000-0000-0000-0000-00000000000b' and category = 'tasks')::int, 1,
  'con la categoría desactivada no hay avisos nuevos de tareas');

select * from finish();
rollback;
