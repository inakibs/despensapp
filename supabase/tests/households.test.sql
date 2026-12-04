begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(29);

-- a: owner, b: admin, c: member, d: viewer, e: ajeno, f: sin confirmar
insert into auth.users (id, email, email_confirmed_at)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com',
  case when x <> 'f' then now() end
from unnest(array['a','b','c','d','e','f']) x;

create schema testing;
create function testing.act_as(x text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub',
    '00000000-0000-0000-0000-00000000000' || x, 'role', 'authenticated')::text, true)
$$;
create function testing.uid(x text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || x)::uuid
$$;
create temp table ctx (k text primary key, v text);
grant all on ctx to authenticated;
grant usage on schema testing to anon, authenticated;
grant execute on all functions in schema testing to authenticated;
create function testing.get(key text) returns text language sql as $$ select v from ctx where k = key $$;
grant execute on function testing.get(text) to authenticated;

set local role anon;
select throws_ok('select * from households', '42501', null, 'anon no lee hogares');
select throws_ok($$ select create_household('x') $$, '42501', null, 'anon no crea hogares');
reset role;
set local role authenticated;

select testing.act_as('f');
select throws_ok($$ select create_household('x') $$, 'P0001', 'not_allowed', 'sin correo confirmado no crea');

select testing.act_as('a');
insert into ctx select 'h', create_household('  Casa  ');
select is((select name from households), 'Casa', 'crea el hogar y lo ve');
select throws_ok($$ insert into households (name) values ('x') $$, '42501', null, 'sin insert directo');
select throws_ok($$ update household_members set role = 'viewer' $$, '42501', null, 'sin cambios directos de rol');
select throws_ok($$ select leave_household(testing.get('h')::uuid); set constraints all immediate $$,
  'P0001', 'household_requires_owner', 'el único propietario no puede salir');
set constraints all deferred;

insert into ctx select 'tb', create_invitation(testing.get('h')::uuid, ' B@Example.com ', 'admin');
insert into ctx select 'tc', create_invitation(testing.get('h')::uuid, 'c@example.com', 'member');
insert into ctx select 'td', create_invitation(testing.get('h')::uuid, 'd@example.com', 'viewer');
select throws_ok('select token_hash from household_invitations', '42501', null, 'el hash no se lee');

select testing.act_as('e');
select is_empty('select 1 from households', 'un ajeno no ve el hogar');
select is_empty('select 1 from household_members', 'ni sus miembros');
select throws_ok($$ select accept_invitation(testing.get('tb')) $$, 'P0001', 'invalid_invitation',
  'la invitación solo sirve para su correo');

select testing.act_as('b');
select lives_ok($$ select accept_invitation(testing.get('tb')) $$, 'b acepta');
select throws_ok($$ select accept_invitation(testing.get('tb')) $$, 'P0001', 'invalid_invitation', 'un solo uso');
select testing.act_as('c');
select accept_invitation(testing.get('tc'));
select testing.act_as('d');
select accept_invitation(testing.get('td'));
select is((select count(*) from household_members)::int, 4, 'la lectora ve a los miembros');
select is((select count(*) from profiles)::int, 4, 've los perfiles de quienes comparten hogar');
select is_empty('select 1 from household_invitations', 'pero no las invitaciones');
select is_empty('select 1 from audit_logs', 'ni la auditoría');
select is_empty($$ update households set name = 'x' returning id $$, 'la lectora no renombra');
select throws_ok($$ select create_invitation(testing.get('h')::uuid, 'e@example.com', 'viewer') $$,
  'P0001', 'not_allowed', 'la lectora no invita');

select testing.act_as('b');
select throws_ok($$ select create_invitation(testing.get('h')::uuid, 'e@example.com', 'admin') $$,
  'P0001', 'not_allowed', 'un admin no invita admins');
select throws_ok($$ select set_member(testing.get('h')::uuid, testing.uid('a'), null) $$,
  'P0001', 'not_allowed', 'un admin no toca al propietario');
select throws_ok($$ select set_member(testing.get('h')::uuid, testing.uid('c'), 'admin') $$,
  'P0001', 'not_allowed', 'un admin no asciende');
select lives_ok($$ select set_member(testing.get('h')::uuid, testing.uid('c'), 'viewer') $$,
  'un admin cambia member a viewer');
insert into ctx select 'te', create_invitation(testing.get('h')::uuid, 'e@example.com', 'member');

select testing.act_as('a');
select set_member(testing.get('h')::uuid, testing.uid('b'), null);
select testing.act_as('b');
select is_empty('select 1 from households', 'el expulsado pierde el acceso');
select testing.act_as('e');
select throws_ok($$ select accept_invitation(testing.get('te')) $$, 'P0001', 'invalid_invitation',
  'la invitación de un expulsado deja de valer');

select testing.act_as('c');
select throws_ok($$ select set_household_status(testing.get('h')::uuid, 'archived') $$,
  'P0001', 'not_allowed', 'solo el propietario archiva');
select testing.act_as('a');
select set_household_status(testing.get('h')::uuid, 'archived');
select is_empty($$ update households set name = 'x' returning id $$, 'archivado: no se renombra');
select throws_ok($$ select create_invitation(testing.get('h')::uuid, 'e@example.com', 'viewer') $$,
  'P0001', 'not_allowed', 'archivado: no se invita');
select isnt_empty('select 1 from audit_logs', 'el propietario ve la auditoría');

select * from finish();
rollback;
