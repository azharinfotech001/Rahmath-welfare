-- Phase 2.4 identity and roles (ADR-0007): profiles, staff profiles, the fixed role set, role
-- grants, and the helpers every RLS policy uses. See docs/security/role-matrix.md.

-- One profile per auth user, created by trigger. Phone and email stay in auth.users.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  display_name text check (display_name is null or char_length(display_name) between 1 and 120),
  preferred_locale public.locale_code not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.staff_profiles (
  user_id uuid primary key references public.profiles (id) on delete restrict,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  designation text check (designation is null or char_length(designation) <= 120),
  is_active boolean not null default true,
  -- Why is_active last changed. Required by public.set_staff_active().
  status_reason text check (status_reason is null or char_length(btrim(status_reason)) between 3 and 300),
  invited_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index staff_profiles_invited_by on public.staff_profiles (invited_by);

create table public.roles (
  code public.app_role primary key,
  name text not null,
  description text not null
);

insert into public.roles (code, name, description) values
  ('super_admin', 'Super admin', 'Grants and revokes staff roles; proposes and approves settings changes.'),
  ('society_admin', 'Society admin', 'Oversees the society''s operations.'),
  ('membership_officer', 'Membership officer', 'Reviews applications and documents; approves members.'),
  ('loan_officer', 'Loan officer', 'Reviews Bila Sudi Qarz applications.'),
  ('committee_member', 'Committee member', 'Records committee decisions on loans.'),
  ('finance_officer', 'Finance officer', 'Records and approves financial transactions.'),
  ('collection_officer', 'Collection officer', 'Records repayments collected from members.'),
  ('auditor', 'Auditor', 'Reads authorized records. Cannot change anything.');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.staff_profiles (user_id),
  role public.app_role not null references public.roles (code),
  granted_by uuid not null references public.profiles (id),
  granted_at timestamptz not null default now(),
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id),
  revoke_reason text check (revoke_reason is null or char_length(btrim(revoke_reason)) between 3 and 500),
  check ((revoked_at is null) = (revoked_by is null)),
  check ((revoked_at is null) = (revoke_reason is null)),
  check (revoked_at is null or revoked_at >= granted_at),
  -- An auditor holds no other live role. Enforced here as well as in grant_role(), so no other
  -- path (seed, maintenance SQL, a future function) can combine them.
  constraint user_roles_auditor_exclusive exclude using gist (
    user_id with =, ((role = 'auditor')) with <>
  ) where (revoked_at is null)
);
create unique index user_roles_one_active on public.user_roles (user_id, role) where revoked_at is null;
create index user_roles_user on public.user_roles (user_id);
create index user_roles_role on public.user_roles (role);
create index user_roles_granted_by on public.user_roles (granted_by);
create index user_roles_revoked_by on public.user_roles (revoked_by);

-- A grant is history: the only change allowed is revoking it, once.
create function private.user_roles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Role grants are never deleted; revoke them instead' using errcode = 'P0001';
  end if;
  if old.revoked_at is not null then
    raise exception 'This role grant is already revoked' using errcode = 'P0001';
  end if;
  if (new.id, new.user_id, new.role, new.granted_by, new.granted_at, new.reason)
     is distinct from (old.id, old.user_id, old.role, old.granted_by, old.granted_at, old.reason) then
    raise exception 'Only the revocation fields of a role grant can change' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger user_roles_guard
  before update or delete on public.user_roles
  for each row execute function private.user_roles_guard();
create trigger user_roles_no_truncate
  before truncate on public.user_roles
  for each statement execute function private.reject_change();
create trigger profiles_no_truncate before truncate on public.profiles
  for each statement execute function private.reject_change();
create trigger staff_profiles_no_truncate before truncate on public.staff_profiles
  for each statement execute function private.reject_change();
create trigger roles_no_truncate before truncate on public.roles
  for each statement execute function private.reject_change();

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger staff_profiles_updated_at before update on public.staff_profiles
  for each row execute function private.set_updated_at();

create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function private.audit_row('id', 'display_name', 'preferred_locale');
create trigger staff_profiles_audit after insert or update or delete on public.staff_profiles
  for each row execute function private.audit_row(
    'user_id', 'full_name', 'designation', 'is_active', 'status_reason', 'invited_by'
  );
create trigger roles_audit after insert or update or delete on public.roles
  for each row execute function private.audit_row('code', 'name', 'description');
create trigger user_roles_audit after insert or update or delete on public.user_roles
  for each row execute function private.audit_row(
    'id', 'user_id', 'role', 'granted_by', 'granted_at', 'reason', 'revoked_at', 'revoked_by', 'revoke_reason'
  );

-- New auth users get a profile. Nothing from user-supplied metadata is copied.
create function private.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.create_profile_for_new_user();

-- Staff roles count only at MFA level aal2 and only for an active staff profile. Grants are read
-- live, so a revocation takes effect on the next statement. JWT custom claims are never used.
create function private.has_any_role(wanted public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (
      select 1
      from public.user_roles ur
      join public.staff_profiles sp on sp.user_id = ur.user_id
      where ur.user_id = auth.uid()
        and ur.role = any (wanted)
        and ur.revoked_at is null
        and sp.is_active
    )
$$;

create function private.has_role(wanted public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_any_role(array[wanted])
$$;

-- Any staff role at aal2.
create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_any_role(enum_range(null::public.app_role))
$$;

grant execute on function private.has_any_role(public.app_role[]) to authenticated;
grant execute on function private.has_role(public.app_role) to authenticated;
grant execute on function private.is_staff() to authenticated;

-- Row level security. Reads follow docs/security/role-matrix.md; nobody writes these tables
-- directly. Policies wrap helpers in a subselect so they run once per statement.
alter table public.profiles enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;

grant select on public.profiles, public.staff_profiles, public.roles, public.user_roles to authenticated;
grant select on public.audit_logs to authenticated;

create policy profiles_read_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_read_staff on public.profiles for select to authenticated
  using ((select private.is_staff()));

create policy staff_profiles_read_own on public.staff_profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy staff_profiles_read_admins on public.staff_profiles for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,auditor}')));

create policy roles_read_staff on public.roles for select to authenticated
  using ((select private.is_staff()));

create policy user_roles_read_own on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_roles_read_admins on public.user_roles for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,auditor}')));

create policy audit_logs_read on public.audit_logs for select to authenticated
  using ((select private.has_any_role('{super_admin,auditor}')));

-- The only profile change a person can make: their display name and language.
create function public.update_my_profile(new_display_name text, new_locale public.locale_code)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to update your profile' using errcode = '42501';
  end if;
  update public.profiles
  set display_name = nullif(btrim(new_display_name), ''),
      preferred_locale = new_locale
  where id = auth.uid();
end
$$;

grant execute on function public.update_my_profile(text, public.locale_code) to authenticated;
