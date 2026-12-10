begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(24);

-- a: dueña (escritora), b: miembro escritor, c: ajena, d: lector
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com'
from unnest(array['a','b','c','d']) x;
insert into households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Casa'),
  ('10000000-0000-0000-0000-000000000002', 'Otra');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d', 'viewer'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');
insert into recipes (id, owner_user_id, household_id, visibility, title, servings) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', null, 'private', 'Privada', 2),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'household', 'Del hogar', 2);
insert into recipe_ingredients (recipe_id, ingredient_name, quantity, unit) values
  ('20000000-0000-0000-0000-000000000002', 'Arroz', 200, 'g'),
  ('20000000-0000-0000-0000-000000000002', 'Aceite', 0.1, 'L'),
  ('20000000-0000-0000-0000-000000000001', 'Arroz', 0.1, 'kg');
insert into pantry_items (household_id, name_snapshot, location_id, quantity, unit)
select household_id, 'Arroz', id, 1, 'kg' from pantry_locations
  where name = 'Despensa' and household_id = '10000000-0000-0000-0000-000000000001';

insert into meal_plans (id, household_id, name, start_date, end_date) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Semana',
   '2026-12-07', '2026-12-13');

set local role anon;
select throws_ok('select * from recipes', '42501', null, 'anon no lee recetas');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from recipes)::int, 1, 'miembro ve la del hogar y no la privada');
select is((select count(*) from recipe_ingredients)::int, 2, 'ni los ingredientes de la privada');
update recipes set title = 'X' where id = '20000000-0000-0000-0000-000000000002';
select is((select title from recipes where id = '20000000-0000-0000-0000-000000000002'), 'Del hogar',
  'otro miembro no edita la receta del autor');
select lives_ok($$ insert into recipe_favorites (recipe_id) values ('20000000-0000-0000-0000-000000000002') $$,
  'favorita una receta visible');
select throws_ok($$ insert into recipe_favorites (recipe_id) values ('20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'no marca favorita una invisible');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*) from recipes)::int, 0, 'ajena no ve nada');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$ insert into recipes (visibility, title) values ('public', 'P') $$,
  '42501', null, 'el cliente no crea recetas públicas');
select throws_ok($$ insert into recipes (visibility, household_id, title)
  values ('household', '10000000-0000-0000-0000-000000000002', 'H') $$,
  '42501', null, 'no crea receta en un hogar ajeno');
select throws_ok($$ update recipes set publication = 'approved' $$, '42501', null,
  'el cliente no aprueba publicaciones');
select lives_ok($$ insert into recipes (title) values ('Nueva') returning id $$,
  'la autora crea una receta y la lee en el mismo INSERT');
select lives_ok($$ select recipe_set_publication('20000000-0000-0000-0000-000000000001', true) $$,
  'propone a la biblioteca pública');
select is((select publication from recipes where id = '20000000-0000-0000-0000-000000000001'), 'pending',
  'queda pendiente de revisión');
select is((select count(*) from recipes where visibility = 'public')::int, 0, 'sigue sin ser pública');

select lives_ok($$ insert into meal_plan_entries (meal_plan_id, household_id, recipe_id, title_snapshot,
  scheduled_date, meal_type, servings) values ('30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'Del hogar',
  '2026-12-07', 'lunch', 4) $$, 'planifica una receta del hogar');
select lives_ok($$ insert into meal_plan_entries (meal_plan_id, household_id, recipe_id, title_snapshot,
  scheduled_date, meal_type, servings) values ('30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Privada',
  '2026-12-08', 'dinner', 2) $$, 'la autora planifica su receta privada');

select is((select quantity from plan_shopping('30000000-0000-0000-0000-000000000001') where name = 'Arroz'),
  500::numeric, 'agrupa arroz (kg y g) escalado por raciones');
select is((select pantry_quantity from plan_shopping('30000000-0000-0000-0000-000000000001') where name = 'Arroz'),
  1000::numeric, 'avisa de posible stock convertido a g');
insert into recipe_ingredients (recipe_id, ingredient_name, quantity, unit) values
  ('20000000-0000-0000-0000-000000000002', 'Salsa', 2, 'cda');
select is((select quantity from plan_shopping('30000000-0000-0000-0000-000000000001') where name = 'Salsa'),
  60::numeric, 'las cucharadas se agrupan en ml (2 cda x 15 ml x 2)');
select lives_ok($$ insert into recipe_imports (user_id) values ('00000000-0000-0000-0000-00000000000a') $$,
  'registra una importación propia');
select is((select quantity from pantry_items limit 1), 1::numeric, 'planificar no consume stock');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ insert into meal_plan_entries (meal_plan_id, household_id, recipe_id, title_snapshot,
  scheduled_date, meal_type, servings) values ('30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Privada',
  '2026-12-09', 'dinner', 2) $$, '42501', null, 'no planifica la privada de otra persona');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select throws_ok($$ insert into meal_plans (household_id, name, start_date, end_date)
  values ('10000000-0000-0000-0000-000000000001', 'X', '2026-12-14', '2026-12-20') $$,
  '42501', null, 'lector no crea planes');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ select * from plan_shopping('30000000-0000-0000-0000-000000000001') $$,
  'P0001', 'not_allowed', 'ajena no genera la lista de otro hogar');

select * from finish();
rollback;
