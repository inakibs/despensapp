begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(14);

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
select throws_ok('select * from pets', '42501', null, 'anon no lee mascotas');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select pet_create('10000000-0000-0000-0000-000000000001', 'Toby', 'dog', 'Mestizo', null, null) $$, 'crea mascota');
select throws_ok($$ select pet_create('10000000-0000-0000-0000-000000000001', 'X', 'dragon', null, null, null) $$,
  '23514', null, 'especie inválida');
select throws_ok($$ insert into pets (household_id, name, species)
  values ('10000000-0000-0000-0000-000000000001', 'directa', 'cat') $$, '42501', null, 'no hay INSERT directo');
select lives_ok($$ select pet_appointment_add((select id from pets), 'Vacuna', now() + interval '3 days', 'Clínica') $$, 'añade cita');
select lives_ok($$ select pet_reminder_add((select id from pets), 'Antiparasitario', current_date + 7) $$, 'añade recordatorio');
select lives_ok($$ select pet_reminder_set((select id from pet_reminders), true) $$, 'marca recordatorio');
select is((select status from pet_reminders), 'done', 'queda hecho');
select lives_ok($$ select pet_appointment_set((select id from pet_appointments), 'done') $$, 'cierra la cita');
select throws_ok($$ select pet_appointment_set((select id from pet_appointments), 'cancelled') $$,
  'P0001', 'invalid_status', 'no se reabre ni recancela');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from pets)::int, 1, 'el lector ve la mascota');
select throws_ok($$ select pet_reminder_add((select id from pets), 'Y', current_date) $$,
  'P0001', 'not_allowed', 'el lector no escribe');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from pets)::int + (select count(*) from pet_appointments)::int, 0, 'otro hogar no ve nada');
select throws_ok($$ select pet_archive((select id from pets)) $$, 'P0001', 'not_allowed', 'ni archiva');

select * from finish();
rollback;
