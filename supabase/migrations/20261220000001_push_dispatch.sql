-- Fase 8b (2/3): cola de envío push.
-- Un avisador externo (Edge Function) pide lotes con push_claim y comunica el resultado con push_report.
-- Ambas funciones son solo para service_role. El servidor recomprueba pertenencia, preferencias y
-- horas de silencio en el momento de enviar; cada aviso se entrega como mucho una vez con éxito.

alter table public.notifications
  add column push_state text not null default 'pending' check (push_state in ('pending','sent','skipped','failed')),
  add column push_attempts int not null default 0,
  add column push_next_at timestamptz not null default now();
create index notifications_push_idx on public.notifications (push_next_at) where push_state = 'pending';

-- Los avisos ya existentes no deben enviarse de golpe.
update public.notifications set push_state = 'skipped';

create type public.push_job as (
  notification_id uuid, title text, body text, endpoint text, p256dh text, auth text);

create function public.push_claim(p_limit int default 25) returns setof public.push_job
language plpgsql security definer set search_path = '' as $$
declare n record; pref record; local_now timestamp; in_quiet boolean; wake timestamptz; cnt int;
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then p_limit := 25; end if;
  for n in
    select * from public.notifications
      where push_state = 'pending' and push_next_at <= now()
      order by push_next_at limit p_limit for update skip locked
  loop
    -- Sigue siendo miembro activo del hogar; si no, no se envía.
    if not exists (select 1 from public.household_members m
      where m.household_id = n.household_id and m.user_id = n.user_id and m.status = 'active') then
      update public.notifications set push_state = 'skipped' where id = n.id; continue;
    end if;
    select * into pref from public.notification_preferences where user_id = n.user_id;
    if found and not (case n.category when 'tasks' then pref.tasks when 'activities' then pref.activities
        when 'pets' then pref.pets else pref.pantry end) then
      update public.notifications set push_state = 'skipped' where id = n.id; continue;
    end if;
    -- Horas de silencio en la zona horaria del usuario: se aplaza hasta que terminen.
    if found and pref.quiet_enabled then
      local_now := now() at time zone pref.timezone;
      in_quiet := case when pref.quiet_start <= pref.quiet_end
        then local_now::time >= pref.quiet_start and local_now::time < pref.quiet_end
        else local_now::time >= pref.quiet_start or local_now::time < pref.quiet_end end;
      if in_quiet then
        wake := (local_now::date + pref.quiet_end) at time zone pref.timezone;
        if wake <= now() then wake := wake + interval '1 day'; end if;
        update public.notifications set push_next_at = wake where id = n.id; continue;
      end if;
    end if;
    return query select n.id, n.title, n.body, s.endpoint, s.p256dh, s.auth
      from public.push_subscriptions s where s.user_id = n.user_id;
    get diagnostics cnt = row_count;
    if cnt = 0 then
      update public.notifications set push_state = 'skipped' where id = n.id;
    else
      -- Reserva de 5 minutos: si el envío se corta, se reintenta después.
      update public.notifications set push_attempts = push_attempts + 1,
        push_next_at = now() + interval '5 minutes' where id = n.id;
    end if;
  end loop;
end $$;

-- p_ok: al menos un dispositivo lo recibió. p_gone: endpoints que ya no existen (404/410).
create function public.push_report(p_notification uuid, p_ok boolean, p_gone text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.notifications;
begin
  select * into n from public.notifications where id = p_notification for update;
  if not found then return; end if;
  if p_gone is not null and array_length(p_gone, 1) > 0 then
    delete from public.push_subscriptions where user_id = n.user_id and endpoint = any (p_gone);
  end if;
  if n.push_state <> 'pending' then return; end if;
  if p_ok then
    update public.notifications set push_state = 'sent' where id = n.id;
  elsif n.push_attempts >= 3 then
    update public.notifications set push_state = 'failed' where id = n.id;
  end if;
end $$;

revoke all on function public.push_claim(int), public.push_report(uuid, boolean, text[]) from public, anon, authenticated;
grant execute on function public.push_claim(int), public.push_report(uuid, boolean, text[]) to service_role;
