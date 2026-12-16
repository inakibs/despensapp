-- Fase 8b (3/3): avisos generados por el servidor (tareas, citas, recordatorios, caducidades)
-- y cierre de actividades vencidas aunque nadie tenga la app abierta.
-- Todo es interno (private): lo ejecuta el programador, nunca un cliente. Idempotente por dedupe_key.

-- Cierre por tiempo reutilizable: un hogar concreto o todos (null).
create function private.close_due_activities(p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a record; w record;
begin
  for a in
    update public.household_activities set status = 'finished', closed_at = expected_end_at
      where status = 'running' and expected_end_at <= now()
        and (p_household is null or household_id = p_household)
      returning id, title, household_id
  loop
    for w in select user_id from public.activity_watchers where activity_id = a.id loop
      perform private.notify(w.user_id, a.household_id, 'activities', 'activity', a.id,
        'Actividad terminada', a.title, 'activity:' || a.id);
    end loop;
  end loop;
end $$;
revoke all on function private.close_due_activities(uuid) from public, anon, authenticated;

create or replace function public.activity_sync(p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_household) then raise exception 'not_allowed'; end if;
  perform private.close_due_activities(p_household);
end $$;

-- Fecha local del destinatario (su zona horaria, o Europe/Madrid si no ha guardado preferencias).
create function private.local_today(p_user uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce(
    (select timezone from public.notification_preferences where user_id = p_user), 'Europe/Madrid'))::date;
$$;
revoke all on function private.local_today(uuid) from public, anon, authenticated;

create function private.generate_notifications() returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  perform private.close_due_activities(null);

  -- Tareas vencidas o de hoy: a las personas asignadas, o a todo el hogar si no hay asignación.
  for r in
    select o.id, o.household_id, t.title, m.user_id, o.due_date
      from public.task_occurrences o
      join public.household_tasks t on t.id = o.task_id and t.is_active
      join public.household_members m on m.household_id = o.household_id and m.status = 'active'
     where o.status = 'pending'
       and (not exists (select 1 from public.task_assignments a where a.task_id = o.task_id)
            or exists (select 1 from public.task_assignments a where a.task_id = o.task_id and a.user_id = m.user_id))
  loop
    if r.due_date <= private.local_today(r.user_id) then
      perform private.notify(r.user_id, r.household_id, 'tasks', 'task_occurrence', r.id,
        'Tarea pendiente hoy', r.title, 'task:' || r.id);
    end if;
  end loop;

  -- Citas de mascotas en las próximas 24 horas: a todo el hogar.
  for r in
    select a.id, a.household_id, p.name, m.user_id
      from public.pet_appointments a
      join public.pets p on p.id = a.pet_id and p.is_active
      join public.household_members m on m.household_id = a.household_id and m.status = 'active'
     where a.status = 'scheduled' and a.starts_at > now() and a.starts_at <= now() + interval '24 hours'
  loop
    perform private.notify(r.user_id, r.household_id, 'pets', 'pet_appointment', r.id,
      'Cita de mascota próxima', r.name, 'appt:' || r.id);
  end loop;

  -- Recordatorios de mascotas del día o vencidos.
  for r in
    select x.id, x.household_id, p.name, m.user_id, x.due_date
      from public.pet_reminders x
      join public.pets p on p.id = x.pet_id and p.is_active
      join public.household_members m on m.household_id = x.household_id and m.status = 'active'
     where x.status = 'pending'
  loop
    if r.due_date <= private.local_today(r.user_id) then
      perform private.notify(r.user_id, r.household_id, 'pets', 'pet_reminder', r.id,
        'Recordatorio de mascota', r.name, 'prem:' || r.id);
    end if;
  end loop;

  -- Caducidades: un resumen diario por hogar y persona (productos que caducan en 3 días o ya caducados).
  for r in
    select i.household_id, m.user_id, count(*)::int as n
      from public.pantry_items i
      join public.household_members m on m.household_id = i.household_id and m.status = 'active'
     where i.status = 'available' and i.date_type <> 'unknown' and i.date_value <= current_date + 3
     group by i.household_id, m.user_id
  loop
    perform private.notify(r.user_id, r.household_id, 'pantry', 'pantry_summary', null,
      'Productos a punto de caducar', r.n || case when r.n = 1 then ' producto' else ' productos' end,
      'pantry:' || r.household_id || ':' || private.local_today(r.user_id));
  end loop;
end $$;
revoke all on function private.generate_notifications() from public, anon, authenticated;
