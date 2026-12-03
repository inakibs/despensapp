begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(1);

select is_empty(
  $$ select c.relname::text
     from pg_catalog.pg_class c
     where c.relnamespace = 'public'::regnamespace
       and c.relkind in ('r', 'p')
       and not c.relrowsecurity $$,
  'Todas las tablas de public tienen RLS activado'
);

select * from finish();
rollback;
