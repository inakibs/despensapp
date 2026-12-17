begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

-- Una sola política permisiva de SELECT por tabla (evita evaluar varias por fila).
select is((select max(n)::int from (
  select count(*) as n from pg_policies
  where schemaname = 'public' and cmd in ('SELECT', 'ALL') and permissive = 'PERMISSIVE'
  group by tablename) t), 1, 'una política de SELECT/ALL por tabla');

-- Ninguna política usa auth.uid() sin envolver en (select ...).
select is((select count(*)::int from pg_policies where schemaname = 'public'
  and (coalesce(qual, '') ~ 'auth\.uid\(\)' and coalesce(qual, '') !~ 'SELECT auth\.uid\(\)'
    or coalesce(with_check, '') ~ 'auth\.uid\(\)' and coalesce(with_check, '') !~ 'SELECT auth\.uid\(\)')),
  0, 'auth.uid() siempre envuelto en select');

-- Ninguna función privilegiada sin search_path fijado en public.
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  0, 'todas las SECURITY DEFINER fijan search_path');

-- Las funciones privadas no son ejecutables por clientes.
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and p.proname in ('notify', 'generate_notifications', 'close_due_activities')
    and has_function_privilege('authenticated', p.oid, 'execute')), 0, 'private.notify/generate/close no son ejecutables');

select * from finish();
rollback;
