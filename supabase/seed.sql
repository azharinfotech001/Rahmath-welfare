-- DEMO DATA FOR LOCAL DEVELOPMENT ONLY. Never run against a hosted project.
-- Every person here is invented and every name starts with "DEMO". Phone numbers are in the
-- 9190000000xx range that supabase/config.jsonc maps to the fixed code 123456; emails use
-- example.com, which is reserved and receives no mail. The shared password below exists only in
-- this file and only works against the local stack.
--
-- Sign in to apps/admin as a demo staff member with the email below and password DemoOnly2026Local,
-- then enrol TOTP when asked: staff roles only count after MFA.

-- Refuse to run anywhere but the local stack. The local stack sets app.settings.jwt_secret to the
-- CLI's well-known development value; a hosted project never has it. Its hash is compared so the
-- value itself is not in this file. If this check fails, nothing below runs.
do $$
begin
  if md5(coalesce(current_setting('app.settings.jwt_secret', true), '')) <> '2a60121f68a3f2b1fb7de7040cb89646' then
    raise exception 'supabase/seed.sql holds demo data for the local stack only, and this database is not the local stack. Nothing was seeded.';
  end if;
end
$$;

create temp table demo_people (
  label text primary key,
  email text,
  phone text,
  full_name text,
  staff_role public.app_role
) on commit drop;

insert into demo_people values
  ('super_admin_a', 'demo.superadmin.a@example.com', null, 'DEMO Super Admin A', 'super_admin'),
  ('super_admin_b', 'demo.superadmin.b@example.com', null, 'DEMO Super Admin B', 'super_admin'),
  ('membership_officer', 'demo.membership@example.com', null, 'DEMO Membership Officer', 'membership_officer'),
  ('auditor', 'demo.auditor@example.com', null, 'DEMO Auditor', 'auditor'),
  ('member_one', null, '919000000001', 'DEMO Member One', null),
  ('member_two', null, '919000000002', 'DEMO Member Two', null),
  ('applicant', null, '919000000003', 'DEMO Applicant', null);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, phone, phone_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  -- The auth server cannot read these as NULL; accounts it creates itself store empty strings.
  confirmation_token, recovery_token, email_change_token_new, email_change, phone_change,
  phone_change_token, email_change_token_current, reauthentication_token
)
select
  gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  email,
  case when email is not null then extensions.crypt('DemoOnly2026Local', extensions.gen_salt('bf')) end,
  case when email is not null then now() end,
  phone,
  case when phone is not null then now() end,
  jsonb_build_object('provider', case when email is not null then 'email' else 'phone' end,
                     'providers', jsonb_build_array(case when email is not null then 'email' else 'phone' end)),
  jsonb_build_object('demo_label', label),
  now(), now(),
  '', '', '', '', '', '', '', ''
from demo_people;

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select
  gen_random_uuid(), u.id, coalesce(u.email, u.phone),
  case when u.email is not null then 'email' else 'phone' end,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'phone', u.phone,
                     'email_verified', u.email is not null, 'phone_verified', u.phone is not null),
  now(), now(), now()
from auth.users u
where u.raw_user_meta_data ? 'demo_label';

update public.profiles p
set display_name = d.full_name
from auth.users u
join demo_people d on d.label = u.raw_user_meta_data ->> 'demo_label'
where p.id = u.id;

-- Staff profiles and roles. Super admin A is recorded as granting everyone else's role.
insert into public.staff_profiles (user_id, full_name, designation)
select u.id, d.full_name, 'DEMO'
from demo_people d
join auth.users u on u.raw_user_meta_data ->> 'demo_label' = d.label
where d.staff_role is not null;

insert into public.user_roles (user_id, role, granted_by, reason)
select u.id, d.staff_role,
       (select id from auth.users where raw_user_meta_data ->> 'demo_label' = 'super_admin_a'),
       'DEMO seed'
from demo_people d
join auth.users u on u.raw_user_meta_data ->> 'demo_label' = d.label
where d.staff_role is not null;

-- Two approved members and one open application.
with officer as (
  select id from auth.users where raw_user_meta_data ->> 'demo_label' = 'membership_officer'
),
approved as (
  select u.id as user_id, d.full_name, d.label,
         row_number() over (order by d.label) as n
  from demo_people d
  join auth.users u on u.raw_user_meta_data ->> 'demo_label' = d.label
  where d.label in ('member_one', 'member_two')
),
new_members as (
  insert into public.members (user_id, member_no, full_name, district)
  select user_id, private.next_member_number(), full_name, 'DEMO district'
  from approved
  returning id, user_id
),
applications as (
  insert into public.membership_applications (
    reference, applicant_id, status, full_name, district, submitted_at, reviewed_by, reviewed_at, member_id,
    mobile_number
  )
  select private.next_application_reference(), m.user_id, 'approved',
         a.full_name, 'DEMO district', now() - interval '7 days', (select id from officer), now(), m.id,
         (select '+' || u.phone from auth.users u where u.id = m.user_id)
  from new_members m
  join approved a on a.user_id = m.user_id
  returning id, member_id
)
insert into public.memberships (member_id, application_id, started_on, approved_by)
select member_id, id, current_date, (select id from officer)
from applications;

insert into public.membership_applications (
  reference, applicant_id, status, full_name, district, submitted_at, mobile_number
)
select private.next_application_reference(), u.id, 'submitted', d.full_name,
       'DEMO district', now(), '+' || d.phone
from demo_people d
join auth.users u on u.raw_user_meta_data ->> 'demo_label' = d.label
where d.label = 'applicant';

insert into public.notification_outbox (recipient_id, template_key, status, delivered_at)
select u.id, 'membership.approved', 'delivered', now()
from auth.users u
where u.raw_user_meta_data ->> 'demo_label' in ('member_one', 'member_two');
