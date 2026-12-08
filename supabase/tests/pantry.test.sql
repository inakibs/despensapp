begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(20);

-- a: propietario, b: lectora, c: ajeno
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com'
from unnest(array['a','b','c']) x;
insert into households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Casa'),
  ('10000000-0000-0000-0000-000000000002', 'Otra');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'viewer'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');

select is((select count(*) from pantry_locations
  where household_id = '10000000-0000-0000-0000-000000000001')::int, 3, 'ubicaciones iniciales');
create schema testing;
create table testing.loc as
  select id, household_id, name from pantry_locations;
grant usage on schema testing to authenticated;
grant select on testing.loc to authenticated;

set local role anon;
select throws_ok('select * from pantry_items', '42501', null, 'anon no lee');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok($$ select pantry_add('10000000-0000-0000-0000-000000000001', 'Leche', null, null, null,
  (select id from testing.loc where name = 'Nevera' and household_id = '10000000-0000-0000-0000-000000000001'),
  4, 'L', 'expiry', '2026-12-10', false, null) $$, 'añade un lote');
select is((select quantity from pantry_items), 4::numeric, 'cantidad inicial');
select is((select sum(quantity_delta) from pantry_movements), 4::numeric, 'entrada registrada');
select throws_ok($$ select pantry_add('10000000-0000-0000-0000-000000000001', 'X', null, null, null,
  (select id from testing.loc where household_id = '10000000-0000-0000-0000-000000000002' limit 1),
  1, 'ud', 'unknown', null, false, null) $$, 'P0001', 'invalid_location', 'rechaza ubicación de otro hogar');
select throws_ok($$ select pantry_add('10000000-0000-0000-0000-000000000001', 'X', null, null, null,
  (select id from testing.loc where name = 'Nevera' and household_id = '10000000-0000-0000-0000-000000000001'),
  1, 'caja', 'unknown', null, false, null) $$, '23514', null, 'rechaza unidades fuera de la lista');
select throws_ok($$ select pantry_add('10000000-0000-0000-0000-000000000001', 'X', null, null, null,
  (select id from testing.loc where name = 'Nevera' and household_id = '10000000-0000-0000-0000-000000000001'),
  1, 'ud', 'expiry', null, false, null) $$, '23514', null, 'la caducidad exige fecha');
select lives_ok($$ select pantry_use((select id from pantry_items), 1.5, 'consume', null) $$, 'consume parte');
select throws_ok($$ select pantry_use((select id from pantry_items), 10, 'consume', null) $$,
  'P0001', 'invalid_quantity', 'no consume más de lo que hay');
select lives_ok($$ select pantry_set_frozen((select id from pantry_items), true) $$, 'congela');
select is((select date_value from pantry_items), '2026-12-10'::date, 'congelar no cambia la fecha');
select lives_ok($$ select pantry_move((select id from pantry_items),
  (select id from testing.loc where name = 'Congelador' and household_id = '10000000-0000-0000-0000-000000000001')) $$, 'mueve');
select lives_ok($$ select pantry_use((select id from pantry_items), 2.5, 'waste', 'caducado') $$, 'desperdicia el resto');
select is((select status from pantry_items), 'wasted', 'lote agotado');
select is((select quantity from pantry_items), (select sum(quantity_delta) from pantry_movements),
  'los movimientos cuadran con la cantidad');
select throws_ok($$ update pantry_items set quantity = 99 $$, '42501', null, 'no edita lotes directamente');
select throws_ok($$ delete from pantry_locations where name = 'Congelador' $$, '23503', null,
  'no borra una ubicación con lotes');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select pantry_add('10000000-0000-0000-0000-000000000001', 'X', null, null, null,
  (select id from testing.loc limit 1), 1, 'ud', 'unknown', null, false, null) $$,
  'P0001', 'not_allowed', 'la lectora no añade');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from pantry_items)::int, 0, 'un ajeno no ve lotes');

select * from finish();
rollback;
