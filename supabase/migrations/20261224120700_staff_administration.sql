-- Phase 2.10 staff administration: the only way staff profiles and role grants change.
-- Every function requires a super admin at MFA level aal2 (ADR-0007) and a reason. Row audit
-- triggers record each change.
--
-- Super admin itself is two-person (society decision, 2026-12-24): one super admin proposes
-- granting or removing it, a different super admin approves, and neither may be the person being
-- changed. Otherwise one super admin could create a second account, promote it, and use it to
-- approve their own settings changes. The first two super admins come from a one-time bootstrap.
--
-- Concurrency: each function first takes one transaction-level advisory lock and only then checks
-- the caller. Staff changes therefore run one at a time, and every check sees all changes committed
-- before it: a super admin revoked a moment ago cannot finish a change, and two changes can never
-- both remove "the last" super admin.

create function private.lock_staff_administration()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('private.staff_administration'));
end
$$;

-- Whether someone has a verified authenticator (TOTP or a security key). Without one, whoever
-- holds their password could enrol the first factor and reach aal2, so roles wait for it.
create function private.has_verified_factor(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.mfa_factors f
    where f.user_id = target and f.status = 'verified' and f.factor_type in ('totp', 'webauthn')
  )
$$;

-- Counts super admins who can still act: a live grant, an active staff profile and a verified
-- authenticator.
create function private.active_super_admin_count(excluding uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.user_roles ur
  join public.staff_profiles sp on sp.user_id = ur.user_id
  where ur.role = 'super_admin' and ur.revoked_at is null and sp.is_active
    and private.has_verified_factor(ur.user_id)
    and ur.user_id is distinct from excluding
$$;

-- Turns an invited auth user into a staff member (the invitation itself is sent by an Edge
-- Function in apps/admin, task 2.13). A staff profile alone grants nothing; roles do.
create function public.create_staff_profile(target_user uuid, staff_full_name text, staff_designation text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_staff_administration();
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can add staff' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = target_user) then
    raise exception 'There is no account with that id' using errcode = 'P0001';
  end if;
  insert into public.staff_profiles (user_id, full_name, designation, invited_by)
  values (target_user, btrim(staff_full_name), nullif(btrim(staff_designation), ''), auth.uid());
exception
  when unique_violation then
    raise exception 'That person already has a staff profile' using errcode = 'P0001';
end
$$;

-- Deactivating someone revokes every role they hold, with the same reason; reactivating restores
-- none, so each role has to be granted again deliberately.
create function public.set_staff_active(target_user uuid, make_active boolean, change_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_staff_administration();
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can change staff status' using errcode = '42501';
  end if;
  if target_user = auth.uid() then
    raise exception 'You cannot change your own staff status' using errcode = '42501';
  end if;
  if make_active is null or change_reason is null or char_length(btrim(change_reason)) < 3 then
    raise exception 'Give a reason for changing staff status' using errcode = 'P0001';
  end if;
  -- Deactivating revokes every role, so for a super admin it would be a one-person removal.
  if not make_active
     and exists (select 1 from public.user_roles
                 where user_id = target_user and role = 'super_admin' and revoked_at is null) then
    raise exception 'Remove their super admin role first; that needs a second super admin' using errcode = 'P0001';
  end if;

  update public.staff_profiles set is_active = make_active, status_reason = btrim(change_reason)
  where user_id = target_user and is_active <> make_active;
  if not found then
    if exists (select 1 from public.staff_profiles where user_id = target_user) then
      raise exception 'That staff member is already %', case when make_active then 'active' else 'inactive' end
        using errcode = 'P0001';
    end if;
    raise exception 'That person has no staff profile' using errcode = 'P0001';
  end if;

  if not make_active then
    update public.user_roles
    set revoked_at = now(), revoked_by = auth.uid(), revoke_reason = btrim(change_reason)
    where user_id = target_user and revoked_at is null;
  end if;
end
$$;

-- The checks every new grant must pass, whichever path makes it.
create function private.assert_role_grantable(target_user uuid, wanted public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public.app_role[];
begin
  if not exists (select 1 from public.staff_profiles where user_id = target_user and is_active) then
    raise exception 'Roles can only be granted to someone with an active staff profile' using errcode = 'P0001';
  end if;
  if not private.has_verified_factor(target_user) then
    raise exception 'Roles can only be granted to someone who has set up an authenticator app' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(role), '{}') into held
  from public.user_roles where user_id = target_user and revoked_at is null;

  if wanted = any (held) then
    raise exception 'That person already has this role' using errcode = 'P0001';
  end if;
  if (wanted = 'auditor' and cardinality(held) > 0) or 'auditor' = any (held) then
    raise exception 'An auditor cannot hold any other role' using errcode = 'P0001';
  end if;
end
$$;

create function public.grant_role(target_user uuid, granted_role public.app_role, grant_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  grant_id uuid;
begin
  perform private.lock_staff_administration();
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can grant roles' using errcode = '42501';
  end if;
  if target_user = auth.uid() then
    raise exception 'You cannot grant a role to yourself' using errcode = '42501';
  end if;
  if granted_role = 'super_admin' then
    raise exception 'Super admin is granted and removed only through a request that a second super admin approves'
      using errcode = 'P0001';
  end if;
  perform private.assert_role_grantable(target_user, granted_role);

  insert into public.user_roles (user_id, role, granted_by, reason)
  values (target_user, granted_role, auth.uid(), btrim(grant_reason))
  returning id into grant_id;
  return grant_id;
end
$$;

-- Revoking your own role is allowed (it can only reduce access). Super admin goes through a request.
create function public.revoke_role(target_user uuid, revoked_role public.app_role, revocation_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_staff_administration();
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can revoke roles' using errcode = '42501';
  end if;
  if revoked_role = 'super_admin' then
    raise exception 'Super admin is granted and removed only through a request that a second super admin approves'
      using errcode = 'P0001';
  end if;

  update public.user_roles
  set revoked_at = now(), revoked_by = auth.uid(), revoke_reason = btrim(revocation_reason)
  where user_id = target_user and role = revoked_role and revoked_at is null;
  if not found then
    raise exception 'That person does not have this role' using errcode = 'P0001';
  end if;
end
$$;

grant execute on function public.create_staff_profile(uuid, text, text) to authenticated;
grant execute on function public.set_staff_active(uuid, boolean, text) to authenticated;
grant execute on function public.grant_role(uuid, public.app_role, text) to authenticated;
grant execute on function public.revoke_role(uuid, public.app_role, text) to authenticated;

-- Two-person super admin changes -----------------------------------------------------------------

create type public.super_admin_change as enum ('grant', 'revoke');

create table public.super_admin_change_requests (
  id uuid primary key default gen_random_uuid(),
  target_user uuid not null references public.staff_profiles (user_id),
  change public.super_admin_change not null,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  status public.change_request_status not null default 'pending',
  requested_by uuid not null references public.profiles (id),
  requested_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  decision_reason text check (decision_reason is null or char_length(btrim(decision_reason)) between 3 and 500),
  check ((status = 'pending') = (decided_by is null)),
  check ((decided_by is null) = (decided_at is null)),
  check ((decided_by is null) = (decision_reason is null)),
  check (change <> 'grant' or target_user <> requested_by),
  check (status <> 'approved' or (decided_by <> requested_by and decided_by <> target_user))
);
create unique index super_admin_change_requests_one_pending on public.super_admin_change_requests (target_user)
  where status = 'pending';
create index super_admin_change_requests_target on public.super_admin_change_requests (target_user);
create index super_admin_change_requests_requested_by on public.super_admin_change_requests (requested_by);
create index super_admin_change_requests_decided_by on public.super_admin_change_requests (decided_by);

-- A decided request is final.
create function private.super_admin_change_requests_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or old.status <> 'pending' then
    raise exception 'A decided super admin change request cannot be changed or deleted' using errcode = 'P0001';
  end if;
  if (new.target_user, new.change, new.reason, new.requested_by, new.requested_at)
     is distinct from (old.target_user, old.change, old.reason, old.requested_by, old.requested_at) then
    raise exception 'Only the decision on a super admin change request can be recorded' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger super_admin_change_requests_guard
  before update or delete on public.super_admin_change_requests
  for each row execute function private.super_admin_change_requests_guard();
create trigger super_admin_change_requests_no_truncate
  before truncate on public.super_admin_change_requests
  for each statement execute function private.reject_change();
create trigger super_admin_change_requests_audit
  after insert or update or delete on public.super_admin_change_requests
  for each row execute function private.audit_row(
    'id', 'target_user', 'change', 'reason', 'status', 'requested_by', 'requested_at',
    'decided_by', 'decided_at', 'decision_reason'
  );

alter table public.super_admin_change_requests enable row level security;
grant select on public.super_admin_change_requests to authenticated;
create policy super_admin_change_requests_read on public.super_admin_change_requests for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,auditor}')));

create function public.request_super_admin_change(
  target_user uuid,
  proposed_change public.super_admin_change,
  change_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_id uuid;
begin
  perform private.lock_staff_administration();
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can propose super admin changes' using errcode = '42501';
  end if;
  if proposed_change = 'grant' then
    perform private.assert_role_grantable(target_user, 'super_admin');
  elsif not exists (select 1 from public.user_roles
                    where user_id = target_user and role = 'super_admin' and revoked_at is null) then
    raise exception 'That person is not a super admin' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.super_admin_change_requests
             where super_admin_change_requests.target_user = request_super_admin_change.target_user
               and status = 'pending') then
    raise exception 'A super admin change for this person is already waiting for approval' using errcode = 'P0001';
  end if;

  insert into public.super_admin_change_requests (target_user, change, reason, requested_by)
  values (target_user, proposed_change, btrim(change_reason), auth.uid())
  returning id into request_id;
  return request_id;
end
$$;

-- A different super admin, who is not the person being changed, approves; the change applies in
-- the same transaction, after every check runs again.
create function public.approve_super_admin_change(request_id uuid, approval_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request public.super_admin_change_requests;
begin
  perform private.lock_staff_administration();
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can approve super admin changes' using errcode = '42501';
  end if;

  select * into request from public.super_admin_change_requests where id = request_id for update;
  if not found or request.status <> 'pending' then
    raise exception 'There is no pending super admin change with that id' using errcode = 'P0001';
  end if;
  if request.requested_by = auth.uid() then
    raise exception 'A different super admin must approve this change' using errcode = '42501';
  end if;
  if request.target_user = auth.uid() then
    raise exception 'Nobody can decide a super admin change about themselves' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.user_roles ur
    join public.staff_profiles sp on sp.user_id = ur.user_id
    where ur.user_id = request.requested_by and ur.role = 'super_admin' and ur.revoked_at is null and sp.is_active
  ) then
    raise exception 'The person who proposed this change is no longer an active super admin' using errcode = 'P0001';
  end if;

  if request.change = 'grant' then
    perform private.assert_role_grantable(request.target_user, 'super_admin');
    insert into public.user_roles (user_id, role, granted_by, reason)
    values (request.target_user, 'super_admin', auth.uid(), request.reason);
  else
    if private.active_super_admin_count(request.target_user) = 0 then
      raise exception 'The last active super admin cannot be removed' using errcode = 'P0001';
    end if;
    update public.user_roles
    set revoked_at = now(), revoked_by = auth.uid(), revoke_reason = request.reason
    where user_id = request.target_user and role = 'super_admin' and revoked_at is null;
    if not found then
      raise exception 'That person is not a super admin' using errcode = 'P0001';
    end if;
  end if;

  update public.super_admin_change_requests
  set status = 'approved', decided_by = auth.uid(), decided_at = now(), decision_reason = btrim(approval_reason)
  where id = request_id;
end
$$;

-- Any super admin except the person concerned may reject, the proposer included (to withdraw).
create function public.reject_super_admin_change(request_id uuid, rejection_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_staff_administration();
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can reject super admin changes' using errcode = '42501';
  end if;
  if exists (select 1 from public.super_admin_change_requests where id = request_id and target_user = auth.uid()) then
    raise exception 'Nobody can decide a super admin change about themselves' using errcode = '42501';
  end if;
  update public.super_admin_change_requests
  set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_reason = btrim(rejection_reason)
  where id = request_id and status = 'pending';
  if not found then
    raise exception 'There is no pending super admin change with that id' using errcode = 'P0001';
  end if;
end
$$;

-- One-time setup of the first two super admins, run by the technical custodian as the database
-- owner (for example from the SQL editor) after both people have signed up and set up an
-- authenticator app. No API role can call it. It refuses once any super admin grant has ever
-- existed, so it cannot be used to add a third. Each founder's grant names the other as granter;
-- the audit log shows the bootstrap as a change with no signed-in actor.
create function private.bootstrap_super_admins(
  first_user uuid,
  first_full_name text,
  second_user uuid,
  second_full_name text,
  setup_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_staff_administration();
  if exists (select 1 from public.user_roles where role = 'super_admin') then
    raise exception 'Super admins already exist; add more through request_super_admin_change' using errcode = 'P0001';
  end if;
  if first_user is null or second_user is null or first_user = second_user then
    raise exception 'The bootstrap needs two different people' using errcode = 'P0001';
  end if;
  if not private.has_verified_factor(first_user) or not private.has_verified_factor(second_user) then
    raise exception 'Both people must set up an authenticator app first' using errcode = 'P0001';
  end if;

  insert into public.staff_profiles (user_id, full_name)
  values (first_user, btrim(first_full_name)), (second_user, btrim(second_full_name))
  on conflict (user_id) do nothing;
  if exists (select 1 from public.staff_profiles where user_id in (first_user, second_user) and not is_active) then
    raise exception 'Both people need an active staff profile' using errcode = 'P0001';
  end if;

  insert into public.user_roles (user_id, role, granted_by, reason)
  values (first_user, 'super_admin', second_user, btrim(setup_reason)),
         (second_user, 'super_admin', first_user, btrim(setup_reason));
end
$$;

grant execute on function public.request_super_admin_change(uuid, public.super_admin_change, text) to authenticated;
grant execute on function public.approve_super_admin_change(uuid, text) to authenticated;
grant execute on function public.reject_super_admin_change(uuid, text) to authenticated;
