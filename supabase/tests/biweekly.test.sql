begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(12);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','c','d']) x;
insert into households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Casa'),
  ('10000000-0000-0000-0000-000000000002', 'Otra');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d', 'viewer'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');
insert into recipes (id, owner_user_id, household_id, visibility, title, servings) values
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'household', 'Arroz con leche', 2);
insert into recipe_ingredients (recipe_id, ingredient_name, quantity, unit) values
  ('20000000-0000-0000-0000-000000000002', 'Arroz', 200, 'g');
insert into meal_plans (id, household_id, name, start_date, end_date) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Semana', '2026-12-07', '2026-12-13'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Otra', '2026-12-07', '2026-12-13');
insert into meal_plan_entries (meal_plan_id, household_id, recipe_id, title_snapshot, scheduled_date, meal_type, servings) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000002', 'Arroz con leche', '2026-12-08', 'lunch', 2);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$ select plan_copy_week('30000000-0000-0000-0000-000000000001') $$, 'P0001', 'plan_too_short', 'una semana no se copia');
select lives_ok($$ select plan_extend('30000000-0000-0000-0000-000000000001') $$, 'amplía a 14 días');
select is((select end_date from meal_plans where id = '30000000-0000-0000-0000-000000000001'), '2026-12-20'::date, 'termina el día 14');
select is((select plan_copy_week('30000000-0000-0000-0000-000000000001')), 1, 'copia la comida de la semana 1');
select is((select scheduled_date from meal_plan_entries where scheduled_date > '2026-12-13'), '2026-12-15'::date, 'a la semana siguiente (+7)');
select is((select quantity from plan_shopping('30000000-0000-0000-0000-000000000001')), 400::numeric, 'compra de 14 días (2 comidas)');
select is((select quantity from plan_shopping('30000000-0000-0000-0000-000000000001', '2026-12-07', '2026-12-13')), 200::numeric,
  'compra acotada a la semana 1');
select is((select count(*) from plan_shopping('30000000-0000-0000-0000-000000000001', '2026-12-21', '2026-12-27'))::int, 0, 'rango sin comidas: vacía');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select throws_ok($$ select plan_extend('30000000-0000-0000-0000-000000000001') $$, 'P0001', 'not_allowed', 'el lector no amplía');
select throws_ok($$ select plan_copy_week('30000000-0000-0000-0000-000000000001') $$, 'P0001', 'not_allowed', 'ni copia');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ select plan_extend('30000000-0000-0000-0000-000000000001') $$, 'P0001', 'not_allowed', 'otro hogar no amplía');
select throws_ok($$ select * from plan_shopping('30000000-0000-0000-0000-000000000001') $$, 'P0001', 'not_allowed', 'ni ve su compra');

select * from finish();
rollback;
