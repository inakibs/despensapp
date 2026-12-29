begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(46);

-- a: autora, b: miembro escritor del hogar 1, c: dueña del hogar 2, d: lectora del hogar 1,
-- e: usuaria sin hogar, m: moderadora
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com'
from unnest(array['a','b','c','d','e','f']) x;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'm@example.com');
insert into households (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Casa'),
  ('10000000-0000-0000-0000-000000000002', 'Otra');
insert into household_members (household_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d', 'viewer'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000c', 'owner');
insert into platform_moderators (user_id) values ('00000000-0000-0000-0000-0000000000a1');

-- Seis recetas completas de a (r1 lleva notas privadas).
insert into recipes (id, owner_user_id, visibility, title, servings, notes)
select ('20000000-0000-0000-0000-00000000000' || n)::uuid, '00000000-0000-0000-0000-00000000000a',
  'private', 'Receta ' || n, 4, case when n = 1 then 'nota privada' end
from generate_series(1, 6) n;
insert into recipe_ingredients (recipe_id, ingredient_name, quantity, unit)
select id, 'Arroz', 200, 'g' from recipes;
insert into recipe_steps (recipe_id, step_number, instruction)
select id, 1, 'Cocer' from recipes;
insert into recipe_tags (recipe_id, tag)
values ('20000000-0000-0000-0000-000000000001', 'rapidas');
-- Una receta incompleta.
insert into recipes (id, owner_user_id, visibility, title)
values ('20000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-00000000000a', 'private', 'Sin pasos');

set local role anon;
select throws_ok($$ select recipe_report('20000000-0000-0000-0000-000000000001', 'spam') $$,
  '42501', null, 'anon no reporta');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$ select recipe_publish('20000000-0000-0000-0000-000000000009', 'Ane') $$,
  'P0001', 'incomplete_recipe', 'no publica una receta incompleta');
select throws_ok($$ select recipe_publish('20000000-0000-0000-0000-000000000001', '  ') $$,
  'P0001', 'invalid_author', 'exige nombre público');
select lives_ok($$ select recipe_publish('20000000-0000-0000-0000-000000000001', 'Ane G.') $$,
  'publica una copia');
select throws_ok($$ select recipe_publish('20000000-0000-0000-0000-000000000001', 'Ane G.') $$,
  'P0001', 'already_published', 'no publica dos veces la misma receta');
select is((select count(*) from recipes where visibility = 'public')::int, 1, 'hay una copia pública');
select is((select notes from recipes where visibility = 'public'), null, 'la copia no lleva notas privadas');
select is((select count(*) from recipes where id = '20000000-0000-0000-0000-000000000001'
  and visibility = 'private' and notes = 'nota privada')::int, 1, 'la original no cambia');
select is((select count(*) from recipe_steps s join recipes r on r.id = s.recipe_id
  where r.visibility = 'public')::int, 1, 'la copia lleva los pasos');
select lives_ok($$ select recipe_publish(id, 'Ane G.') from recipes
  where title in ('Receta 2','Receta 3','Receta 4','Receta 5') $$, 'publica hasta cinco en un día');
select throws_ok($$ select recipe_publish('20000000-0000-0000-0000-000000000006', 'Ane G.') $$,
  'P0001', 'rate_limited', 'la sexta del día se rechaza');
select throws_ok($$ update recipes set visibility = 'public' where title = 'Receta 6' $$,
  '42501', null, 'el cliente no publica por UPDATE');

-- b: miembro escritor
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from recipes where visibility = 'public' and publication = 'approved')::int, 5,
  'otra persona ve la biblioteca');
select is((select count(*) from recipes where visibility = 'private')::int, 0, 'y no ve las privadas de a');
select lives_ok($$ select recipe_save_copy(id, '10000000-0000-0000-0000-000000000001') from recipes
  where title = 'Receta 1' and visibility = 'public' $$, 'guarda una copia en su hogar');
select is((select count(*) from recipes where visibility = 'household' and owner_user_id =
  '00000000-0000-0000-0000-00000000000b' and title = 'Receta 1')::int, 1, 'la copia es suya y del hogar');
select is((select copy_count from recipes where visibility = 'public' and title = 'Receta 1'), 1,
  'cuenta la copia');
select throws_ok($$ select recipe_save_copy(id, '10000000-0000-0000-0000-000000000002') from recipes
  where title = 'Receta 1' and visibility = 'public' $$, 'P0001', 'not_allowed',
  'no guarda en un hogar ajeno');
select throws_ok($$ select recipe_unpublish(id) from recipes where title = 'Receta 2' and visibility = 'public' $$,
  'P0001', 'not_allowed', 'otra persona no retira la receta');
select throws_ok($$ select * from recipe_reports $$, '42501', null, 'los reportes no se leen desde el cliente');
select throws_ok($$ select * from platform_moderators $$, '42501', null, 'la lista de moderadores es privada');

-- d: lectora no guarda copias
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select throws_ok($$ select recipe_save_copy(id, '10000000-0000-0000-0000-000000000001') from recipes
  where title = 'Receta 1' and visibility = 'public' $$, 'P0001', 'not_allowed', 'una lectora no guarda copias');

-- Reportes: 3 personas distintas ocultan la receta.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select lives_ok($$ select recipe_report(id, 'spam') from recipes where title = 'Receta 1' and visibility = 'public' $$,
  'reporta');
select throws_ok($$ select recipe_report(id, 'spam') from recipes where title = 'Receta 1' and visibility = 'public' $$,
  'P0001', 'already_reported', 'un reporte por persona');
select throws_ok($$ select recipe_report(id, 'otro') from recipes where title = 'Receta 3' and visibility = 'public' $$,
  '23514', null, 'motivo inválido');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select recipe_report(id, 'spam') from recipes where title = 'Receta 1' and visibility = 'public' $$,
  'segundo reporte');
select is((select publication from recipes where title = 'Receta 1' and visibility = 'public'), 'approved',
  'con 2 reportes sigue visible');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select lives_ok($$ select recipe_report(id, 'offensive') from recipes where title = 'Receta 1' and visibility = 'public' $$,
  'tercer reporte');
select is((select count(*) from recipes where title = 'Receta 1' and visibility = 'public')::int, 0,
  'con 3 reportes se oculta a los demás');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select publication from recipes where title = 'Receta 1' and visibility = 'public'), 'hidden',
  'la autora la sigue viendo, oculta');
select throws_ok($$ select recipe_report(id, 'spam') from recipes where title = 'Receta 3' and visibility = 'public' $$,
  'P0001', 'own_recipe', 'no reporta la propia');

-- Moderación
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select throws_ok($$ select * from moderation_queue() $$, 'P0001', 'not_allowed', 'una usuaria normal no ve la cola');
select throws_ok($$ select moderation_resolve(id, 'restore') from recipes limit 1 $$, 'P0001', 'not_allowed',
  'ni resuelve');
select is(public.is_platform_moderator(), false, 'no es moderadora');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is(public.is_platform_moderator(), true, 'es moderadora');
select is((select report_count from moderation_queue()), 3, 'la cola muestra la receta con 3 reportes');
select is((select count(*) from moderation_queue())::int, 1, 'solo recetas reportadas');
select is((select count(*) from recipes where visibility = 'private')::int, 0,
  'la moderadora no ve recetas privadas');
select lives_ok($$ select moderation_resolve(recipe_id, 'restore') from moderation_queue() $$,
  'restaura la receta');
select is((select count(*) from moderation_queue())::int, 0, 'los reportes se archivan al resolver');
select is((select publication from recipes where title = 'Receta 1' and visibility = 'public'), 'approved',
  'vuelve a la biblioteca');
select lives_ok($$ select moderation_resolve(id, 'remove') from recipes
  where title = 'Receta 1' and visibility = 'public' $$, 'retira la receta');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select visibility || '/' || publication from recipes where title = 'Receta 1' and published_at is not null
  and visibility = 'private'), 'private/rejected', 'queda privada para su autora');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*) from recipes where title = 'Receta 1')::int, 0, 'y desaparece para las demás');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select recipe_unpublish(id) from recipes where title = 'Receta 2' and visibility = 'public' $$,
  'la autora retira una copia pública');
reset role;
select is((select count(*) from moderation_log)::int, 2, 'las decisiones quedan registradas');

select * from finish();
rollback;
