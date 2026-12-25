-- Each staff role reads exactly what docs/security/role-matrix.md allows, no more and no less.
-- Every role holder looks at records belonging to someone else (member "carol" and the other
-- staff), so "own row" access does not make a test pass.
begin;

-- The matrix, row for row. A (resource, query) pair counts rows the reader does not own.
create temp table matrix (resource text, readers text[], count_query text) on commit drop;
insert into matrix values
  ('profiles', '{super_admin,society_admin,membership_officer,loan_officer,committee_member,finance_officer,collection_officer,auditor}',
   $$select count(*) from public.profiles where id = tests.user_id('carol')$$),
  ('staff_profiles', '{super_admin,society_admin,auditor}',
   $$select count(*) from public.staff_profiles where user_id <> auth.uid()$$),
  ('roles', '{super_admin,society_admin,membership_officer,loan_officer,committee_member,finance_officer,collection_officer,auditor}',
   $$select count(*) from public.roles$$),
  ('user_roles', '{super_admin,society_admin,auditor}',
   $$select count(*) from public.user_roles where user_id <> auth.uid()$$),
  ('audit_logs', '{super_admin,auditor}',
   $$select count(*) from public.audit_logs$$),
  ('organization_settings', '{super_admin,society_admin,membership_officer,loan_officer,committee_member,finance_officer,collection_officer,auditor}',
   $$select count(*) from public.organization_settings$$),
  ('settings_change_requests', '{super_admin,society_admin,auditor}',
   $$select count(*) from public.settings_change_requests$$),
  ('super_admin_change_requests', '{super_admin,society_admin,auditor}',
   $$select count(*) from public.super_admin_change_requests$$),
  ('members', '{super_admin,society_admin,membership_officer,auditor}',
   $$select count(*) from public.members where user_id = tests.user_id('carol')$$),
  -- Operational staff see names, numbers and membership status only, through the directory.
  ('member directory', '{super_admin,society_admin,membership_officer,loan_officer,committee_member,finance_officer,collection_officer,auditor}',
   $$select count(*) from public.member_directory() where full_name = 'TEST carol' and membership_status = 'active'$$),
  ('membership_applications', '{super_admin,society_admin,membership_officer,auditor}',
   $$select count(*) from public.membership_applications where applicant_id = tests.user_id('carol')$$),
  ('memberships', '{super_admin,society_admin,membership_officer,auditor}',
   $$select count(*) from public.memberships$$),
  ('member_documents', '{super_admin,society_admin,membership_officer,auditor}',
   $$select count(*) from public.member_documents where owner_id = tests.user_id('carol')$$),
  -- Nobody reads the files directly: staff open them through log_document_access() (ADR-0009, test 042).
  ('member document files', '{}',
   $$select count(*) from storage.objects where bucket_id = 'member-documents' and name like tests.user_id('carol') || '/%'$$),
  ('consents', '{super_admin,society_admin,membership_officer,auditor}',
   $$select count(*) from public.consents where user_id = tests.user_id('carol')$$),
  ('notification_outbox', '{}',
   $$select count(*) from public.notification_outbox where recipient_id = tests.user_id('carol')$$);

select plan((select count(*)::int * 8 from matrix) + 1);

-- One holder per role, plus a member whose records everyone looks at, and a pending settings
-- change so settings_change_requests has a row.
select tests.make_member('carol');
select tests.create_user(r::text) from unnest(enum_range(null::public.app_role)) as r;
select tests.make_staff(r::text, r) from unnest(enum_range(null::public.app_role)) as r;
insert into public.settings_change_requests (setting, new_value, legal_reference, requested_by)
values ('lending_enabled', 'true', 'TEST resolution 1', tests.user_id('super_admin'));
insert into public.super_admin_change_requests (target_user, change, reason, requested_by)
values (tests.user_id('membership_officer'), 'grant', 'TEST resolution 2', tests.user_id('super_admin'));

select is(
  tests.count_as(r::text, 'aal2', m.count_query) > 0,
  r::text = any (m.readers),
  format('%s %s read %s', r, case when r::text = any (m.readers) then 'can' else 'cannot' end, m.resource)
)
from matrix m
cross join unnest(enum_range(null::public.app_role)) as r
order by m.resource, r;

-- Writes never happen directly, for any signed-in user: only through database functions.
select is_empty(
  $$
    select c.relname, p.privilege
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    cross join unnest(array['insert', 'update', 'delete', 'truncate']) as p(privilege)
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and has_table_privilege('authenticated', c.oid, p.privilege)
  $$,
  'signed-in users hold no insert, update, delete or truncate privilege on any table'
);

select * from finish();
rollback;
