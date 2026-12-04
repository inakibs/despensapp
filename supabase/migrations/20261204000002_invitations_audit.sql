-- 0004_invitations_audit: invitaciones por enlace y auditoría
create table public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  email_normalized text not null check (email_normalized = lower(btrim(email_normalized))),
  token_hash text not null unique,
  role text not null check (role in ('admin','member','viewer')),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index invitations_one_open
  on public.household_invitations (household_id, email_normalized)
  where accepted_at is null and revoked_at is null;
create index invitations_creator_idx
  on public.household_invitations (created_by, created_at);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  resource_id uuid,
  occurred_at timestamptz not null default now()
);
create index audit_logs_household_idx on public.audit_logs (household_id, occurred_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

alter table public.household_invitations enable row level security;
alter table public.audit_logs enable row level security;
revoke all on public.household_invitations, public.audit_logs from anon, authenticated;
-- token_hash nunca es legible desde el cliente
grant select (id, household_id, email_normalized, role, expires_at,
  accepted_at, revoked_at, created_by, created_at)
  on public.household_invitations to authenticated;
grant select on public.audit_logs to authenticated;

create policy invitations_select on public.household_invitations
  for select to authenticated
  using (private.has_role(household_id, array['owner','admin']));
create policy audit_select on public.audit_logs
  for select to authenticated
  using (private.has_role(household_id, array['owner','admin']));

-- Auditoría de altas, bajas y cambios de rol
create function private.audit_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (household_id, actor_id, action, resource_id)
  values (new.household_id, auth.uid(),
    'member.' || new.status || '.' || new.role, new.user_id);
  return null;
end $$;
create trigger members_audit after insert or update of role, status
  on public.household_members
  for each row execute function private.audit_member();

-- Devuelve el token en claro una sola vez; solo se guarda el hash
create function public.create_invitation(p_household uuid, p_email text, p_role text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_id uuid;
begin
  perform 1 from public.households
    where id = p_household and status = 'active' for update;
  if not found
     or not private.has_role(p_household, array['owner','admin'])
     or (p_role = 'admin' and not private.has_role(p_household, array['owner'])) then
    raise exception 'not_allowed';
  end if;
  if (select count(*) from public.household_invitations
      where created_by = auth.uid()
        and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited';
  end if;
  update public.household_invitations set revoked_at = now()
    where household_id = p_household and email_normalized = v_email
      and accepted_at is null and revoked_at is null;
  insert into public.household_invitations
    (household_id, email_normalized, token_hash, role, expires_at, created_by)
  values (p_household, v_email,
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
    p_role, now() + interval '7 days', auth.uid())
  returning id into v_id;
  insert into public.audit_logs (household_id, actor_id, action, resource_id)
    values (p_household, auth.uid(), 'invitation.created', v_id);
  return v_token;
end $$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.household_invitations; v_email text;
begin
  select lower(email) into v_email from auth.users
    where id = auth.uid() and email_confirmed_at is not null;
  select * into inv from public.household_invitations
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    for update;
  if v_email is null or inv.id is null or inv.accepted_at is not null
     or inv.revoked_at is not null or inv.expires_at <= now()
     or inv.email_normalized <> v_email
     or not exists (select 1 from public.households
          where id = inv.household_id and status = 'active')
     -- quien invitó debe conservar el permiso que usó
     or not exists (select 1 from public.household_members
          where household_id = inv.household_id and user_id = inv.created_by
            and status = 'active'
            and (role = 'owner' or (role = 'admin' and inv.role <> 'admin')))
     or exists (select 1 from public.household_members
          where household_id = inv.household_id
            and user_id = auth.uid() and status = 'active') then
    raise exception 'invalid_invitation';
  end if;
  insert into public.household_members (household_id, user_id, role)
    values (inv.household_id, auth.uid(), inv.role)
  on conflict (household_id, user_id) do update
    set role = excluded.role, status = 'active', joined_at = now();
  update public.household_invitations set accepted_at = now() where id = inv.id;
  return inv.household_id;
end $$;

create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare hid uuid;
begin
  update public.household_invitations set revoked_at = now()
    where id = p_id and accepted_at is null and revoked_at is null
      and private.has_role(household_id, array['owner','admin'])
    returning household_id into hid;
  if hid is null then raise exception 'not_allowed'; end if;
  insert into public.audit_logs (household_id, actor_id, action, resource_id)
    values (hid, auth.uid(), 'invitation.revoked', p_id);
end $$;

revoke all on function public.create_invitation(uuid, text, text),
  public.accept_invitation(text), public.revoke_invitation(uuid) from public, anon;
grant execute on function public.create_invitation(uuid, text, text),
  public.accept_invitation(text), public.revoke_invitation(uuid) to authenticated;
