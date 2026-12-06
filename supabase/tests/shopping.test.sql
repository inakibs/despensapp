begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(22);

-- a: propietario, b: lectora, c: ajeno
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com'
from unnest(array['a','b','c']) x;
insert into households (id, name) values ('10000000-0000-0000-0000-000000000001', 'Casa');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'viewer');

select is((select count(*) from shopping_lists)::int, 1, 'solo hay lista de hogar');
create schema testing;
create table testing.ids as select id from shopping_lists;
grant usage on schema testing to authenticated;
grant select on testing.ids to authenticated;

set local role anon;
select throws_ok('select * from shopping_list_items', '42501', null, 'anon no lee');
select throws_ok('select * from product_catalog', '42501', null, 'anon no lee el catálogo');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select isnt_empty('select 1 from product_catalog', 'lee el catálogo');
select throws_ok($$ insert into product_catalog (name, category_id) select 'x', id from product_categories limit 1 $$,
  '42501', null, 'no modifica el catálogo');
select is((select count(*) from shopping_lists)::int, 1, 've la lista del hogar');
select lives_ok($$ insert into shopping_list_items (list_id, name_snapshot)
  select id, 'Leche' from testing.ids $$, 'añade a la lista');
select throws_ok($$ insert into shopping_list_items (list_id, name_snapshot)
  select id, 'LECHE' from testing.ids $$, '23505', null, 'no repite producto');
update shopping_list_items set status = 'purchased';
select isnt_empty('select 1 from shopping_list_items where purchased_at is not null', 'fecha de compra');
select lives_ok($$ update shopping_list_items set status = 'removed' $$, 'conserva lo quitado');
select throws_ok($$ update shopping_list_items set status = 'otro' $$, '23514', null, 'rechaza estados desconocidos');
select lives_ok($$ insert into household_products (household_id, name, category_id)
  select '10000000-0000-0000-0000-000000000001', 'Quinoa roja', id from product_categories limit 1 $$,
  'crea un producto del hogar');
select throws_ok($$ insert into household_products (household_id, name, category_id)
  select '10000000-0000-0000-0000-000000000001', 'QUINOA ROJA', id from product_categories limit 1 $$,
  '23505', null, 'no repite producto del hogar');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from shopping_list_items)::int, 1, 'la lectora ve la lista');
select is_empty($$ update shopping_list_items set status = 'pending' returning id $$, 'no marca');
select throws_ok($$ insert into shopping_list_items (list_id, name_snapshot)
  select id, 'Pan' from testing.ids $$, '42501', null, 'no añade');
select is((select count(*) from household_products)::int, 1, 've los productos del hogar');
select throws_ok($$ insert into household_products (household_id, name, category_id)
  select '10000000-0000-0000-0000-000000000001', 'Otro', id from product_categories limit 1 $$,
  '42501', null, 'no crea productos');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is_empty('select 1 from shopping_list_items', 'un ajeno no ve la lista');
select is_empty('select 1 from household_products', 'ni los productos');
select throws_ok($$ insert into household_products (household_id, name, category_id)
  select '10000000-0000-0000-0000-000000000001', 'Otro', id from product_categories limit 1 $$,
  '42501', null, 'ni crea productos');
select hasnt_column('public', 'shopping_lists', 'owner_user_id', 'sin lista personal');

select * from finish();
rollback;
