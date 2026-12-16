begin;
create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to service_role;
grant execute on all functions in schema extensions to anon, authenticated, service_role;
set search_path = public, extensions;
select plan(13);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b']) x;
insert into households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Casa');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner');
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
  values ('00000000-0000-0000-0000-00000000000a', 'https://push.example/a1', 'k', 'a');
-- Sin silencio para que las pruebas no dependan de la hora.
insert into notification_preferences (user_id, quiet_enabled) values ('00000000-0000-0000-0000-00000000000a', false);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok('select * from push_claim(5)', '42501', null, 'un usuario no puede reclamar envíos');
select throws_ok($$ select push_report(gen_random_uuid(), true, null) $$, '42501', null, 'ni informar resultados');
reset role;

select private.notify('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001',
  'tasks', 'task', null, 'Tarea', 'Basura', 'k1');
set local role service_role;
select is((select count(*) from push_claim(10))::int, 1, 'reclama el aviso con su dispositivo');
select is((select count(*) from push_claim(10))::int, 0, 'reservado: no se vuelve a reclamar enseguida');
reset role;
select is((select push_attempts from notifications), 1, 'cuenta el intento');

select set_config('t.nid', (select id::text from notifications), true);
set local role service_role;
select lives_ok($$ select push_report(current_setting('t.nid')::uuid, true, null) $$, 'informa de éxito');
reset role;
select is((select push_state from notifications), 'sent', 'queda enviado');

-- Sin dispositivos: se omite.
select private.notify('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001',
  'tasks', 'task', null, 'T2', null, 'k2');
delete from push_subscriptions;
set local role service_role;
select is((select count(*) from push_claim(10))::int, 0, 'sin suscripciones no hay envío');
reset role;
select is((select push_state from notifications where dedupe_key = 'k2'), 'skipped', 'y se marca omitido');

-- Horas de silencio: se aplaza.
update notification_preferences set quiet_enabled = true, quiet_start = '00:00', quiet_end = '23:59',
  timezone = 'UTC' where user_id = '00000000-0000-0000-0000-00000000000a';
insert into push_subscriptions (user_id, endpoint, p256dh, auth)
  values ('00000000-0000-0000-0000-00000000000a', 'https://push.example/a2', 'k', 'a');
select private.notify('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001',
  'tasks', 'task', null, 'T3', null, 'k3');
set local role service_role;
select is((select count(*) from push_claim(10))::int, 0, 'en silencio no se envía');
reset role;
select cmp_ok((select push_next_at from notifications where dedupe_key = 'k3'), '>', now(), 'se aplaza al fin del silencio');
select is((select push_state from notifications where dedupe_key = 'k3'), 'pending', 'sigue pendiente');

-- Tras tres intentos fallidos pasa a fallido y se borran los endpoints caducados.
update notification_preferences set quiet_enabled = false;
update notifications set push_attempts = 3, push_next_at = now() where dedupe_key = 'k3';
select set_config('t.nid', (select id::text from notifications where dedupe_key = 'k3'), true);
set local role service_role;
select push_report(current_setting('t.nid')::uuid, false, array['https://push.example/a2']);
reset role;
select is((select push_state from notifications where dedupe_key = 'k3') || (select count(*)::text from push_subscriptions),
  'failed0', 'fallido tras tres intentos y endpoint caducado eliminado');

select * from finish();
rollback;
