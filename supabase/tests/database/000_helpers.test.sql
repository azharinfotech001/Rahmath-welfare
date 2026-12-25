-- Test helpers for the pgTAP suite. This file runs first and COMMITS, so the helpers stay in the
-- local or CI test database. They are never part of a migration and never reach a hosted project.
begin;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
revoke all on schema tests from public;

-- Creates an auth user (the profile row follows from the auth.users trigger) and returns its id.
-- A phone, when given, counts as verified, as it is after a real OTP sign-in.
-- Label is a test-only handle, stored in user metadata, used to look the user up again.
create or replace function tests.create_user(label text, phone text default null)
returns uuid
language sql
as $$
  insert into auth.users (
    id, instance_id, aud, role, email, phone, phone_confirmed_at, raw_user_meta_data, raw_app_meta_data,
    created_at, updated_at
  )
  values (
    gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    label || '@test.invalid', phone, case when phone is not null then now() end,
    jsonb_build_object('test_label', label), '{}'::jsonb, now(), now()
  )
  returning id
$$;

-- Security definer so tests can look users up while acting as a signed-in user.
create or replace function tests.user_id(label text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where raw_user_meta_data ->> 'test_label' = label
$$;

-- Switches the session to the API role a signed-in user's request would run as. Only the claims
-- auth.uid() and auth.jwt() read are set. Use `reset role;` to go back to postgres.
create or replace function tests.authenticate_as(label text, aal text default 'aal1')
returns void
language plpgsql
as $$
declare
  uid uuid := tests.user_id(label);
begin
  if uid is null then
    raise exception 'tests.authenticate_as: no test user labelled %', label;
  end if;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text,
    true
  );
  perform set_config('role', 'authenticated', true);
end
$$;

create or replace function tests.as_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
end
$$;

create or replace function tests.as_service_role()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  perform set_config('role', 'service_role', true);
end
$$;

-- Adds an MFA factor for a test user. Real staff reach aal2 only through a verified TOTP factor.
create or replace function tests.add_factor(label text, factor_status auth.factor_status default 'verified')
returns void
language sql
as $$
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
  values (gen_random_uuid(), tests.user_id(label), 'TEST ' || label, 'totp', factor_status, now(), now(), 'TESTSECRET')
$$;

-- Grants a staff role directly, bypassing grant_role(), so tests can set up any role mix. The
-- person also gets a staff profile and a verified TOTP factor, if they have none yet.
create or replace function tests.make_staff(label text, staff_role public.app_role)
returns void
language plpgsql
as $$
begin
  insert into public.staff_profiles (user_id, full_name)
  values (tests.user_id(label), 'TEST ' || label)
  on conflict (user_id) do nothing;
  if not exists (select 1 from auth.mfa_factors where user_id = tests.user_id(label) and status = 'verified') then
    perform tests.add_factor(label);
  end if;
  insert into public.user_roles (user_id, role, granted_by, reason)
  values (tests.user_id(label), staff_role, tests.user_id(label), 'test setup');
end
$$;

-- Creates an approved member with one of everything a member owns: application, membership,
-- document row and file, consent and a delivered in-app notification. Returns the member id.
create or replace function tests.make_member(label text)
returns uuid
language plpgsql
as $$
declare
  uid uuid := coalesce(tests.user_id(label), tests.create_user(label));
  officer uuid := coalesce(tests.user_id('fixture_officer'), tests.create_user('fixture_officer'));
  serial text := lpad((abs(hashtext(label)) % 1000000)::text, 6, '0');
  application uuid := gen_random_uuid();
  member uuid;
  document uuid := gen_random_uuid();
begin
  insert into public.members (user_id, member_no, full_name, date_of_birth, address_line, district, pin_code)
  values (uid, 'RWS-M-' || serial, 'TEST ' || label, date '1990-01-01', 'TEST address', 'Karimnagar', '505001')
  returning id into member;
  insert into public.membership_applications (
    id, reference, applicant_id, status, full_name, date_of_birth, address_line, submitted_at,
    reviewed_by, reviewed_at, member_id, mobile_number
  )
  values (application, 'RWS-A-2026-' || serial, uid, 'approved', 'TEST ' || label, date '1990-01-01',
          'TEST address', now(), officer, now(), member, '+919000' || serial);
  insert into public.memberships (member_id, application_id, started_on, approved_by)
  values (member, application, current_date, officer);
  insert into public.member_documents (id, owner_id, application_id, kind, storage_path, mime_type, size_bytes, sha256)
  values (document, uid, application, 'address_proof', uid || '/' || document, 'application/pdf', 1000,
          repeat('a', 64));
  insert into storage.objects (bucket_id, name) values ('member-documents', uid || '/' || document);
  insert into public.consents (user_id, purpose, text_version, locale)
  values (uid, 'membership_terms', 'draft-1', 'en');
  insert into public.notification_outbox (recipient_id, template_key, status, delivered_at)
  values (uid, 'membership.approved', 'delivered', now());
  return member;
end
$$;

-- Stands in for the web server after an upload: stores the file's object row and marks the
-- document uploaded. Security definer, so tests can call it while acting as the applicant.
create or replace function tests.store_document(document_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into storage.objects (bucket_id, name)
  select 'member-documents', d.storage_path from public.member_documents d where d.id = store_document.document_id;
  update public.member_documents d set uploaded_at = now() where d.id = store_document.document_id;
end
$$;

-- Runs a count query as a signed-in user and returns the count, leaving the session as postgres.
-- Lets one SELECT check many (user, table) pairs. Call it as postgres.
create or replace function tests.count_as(label text, aal text, count_query text)
returns bigint
language plpgsql
as $$
declare
  result bigint;
begin
  perform tests.authenticate_as(label, aal);
  execute count_query into result;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return result;
exception
  when others then
    perform set_config('role', 'postgres', true);
    perform set_config('request.jwt.claims', '', true);
    raise;
end
$$;

grant usage on schema tests to anon, authenticated, service_role;
grant execute on all functions in schema tests to anon, authenticated, service_role;

select plan(1);
select pass('test helpers installed');
select * from finish();

commit;
