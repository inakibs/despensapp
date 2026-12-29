-- Operación manual (no es una migración): dar o quitar el rol de moderador de plataforma.
-- Un moderador solo ve recetas públicas reportadas (public.moderation_queue); no accede a datos privados.
-- Sustituye el correo y ejecútalo en el editor SQL de Supabase.

-- Alta
insert into public.platform_moderators (user_id)
select id from auth.users where email = 'moderadora@example.com'
on conflict do nothing;

-- Baja
-- delete from public.platform_moderators
--   where user_id = (select id from auth.users where email = 'moderadora@example.com');
