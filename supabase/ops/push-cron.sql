-- Programador del envío push (operación manual, NO es una migración: depende del proyecto).
-- Ejecutar una vez en el proyecto, tras desplegar la función send-push.
-- Llama a la función cada minuto. Si se define DISPATCH_SECRET en la función, añadir la cabecera
-- x-dispatch-secret con el mismo valor (guardado en Vault, no en este fichero).

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'push-dispatch',
  '* * * * *',
  $$ select net.http_post(
       url := 'https://cuetnbkuuiivwyvxglye.supabase.co/functions/v1/send-push',
       headers := jsonb_build_object('Content-Type', 'application/json'),
       body := '{}'::jsonb,
       timeout_milliseconds := 20000
     ) $$
);

-- Genera los avisos (tareas, citas, recordatorios, caducidades) y cierra actividades vencidas.
select cron.schedule('notifications-generate', '*/5 * * * *', $$ select private.generate_notifications() $$);

-- Para pararlos:
--   select cron.unschedule('push-dispatch');
--   select cron.unschedule('notifications-generate');
