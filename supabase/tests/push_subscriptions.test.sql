begin;
create extension if not exists pgtap with schema extensions;
grant execute on all functions in schema extensions to anon, authenticated;
set search_path = public, extensions;
select plan(10);

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@example.com' from unnest(array['a','b']) x;

set local role anon;
select throws_ok('select id from push_subscriptions', '42501', null, 'anon no lee suscripciones');
select throws_ok($$ select push_subscribe('https://push.example/1', 'k', 'a') $$, '42501', null, 'anon no se suscribe');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select push_subscribe('https://push.example/1', 'k1', 'a1') $$, 'se suscribe');
select is((select count(*) from push_subscriptions)::int, 1, 've su suscripción');
select throws_ok('select endpoint from push_subscriptions', '42501', null, 'no puede leer el endpoint');
select throws_ok('select p256dh, auth from push_subscriptions', '42501', null, 'ni las claves');
select throws_ok($$ select push_subscribe('http://inseguro.example/1', 'k', 'a') $$, '23514', null, 'solo https');
select lives_ok($$ select push_subscribe('https://push.example/1', 'k2', 'a2') $$, 'renovar no duplica');
select is((select count(*) from push_subscriptions)::int, 1, 'sigue habiendo una');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*) from push_subscriptions)::int, 0, 'otro usuario no ve las de a');

select * from finish();
rollback;
