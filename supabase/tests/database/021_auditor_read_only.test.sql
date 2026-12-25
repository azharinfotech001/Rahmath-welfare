-- The auditor reads authorized records and cannot change anything: every direct write and every
-- administrative write function fails. (update_my_profile and mark_notification_read act only on
-- the auditor's own profile and inbox, so they are not administrative writes.)
begin;
select plan(14);

select tests.make_member('carol');
select tests.create_user('auditor');
select tests.make_staff('auditor', 'auditor');
select tests.create_user('admin_a');
select tests.make_staff('admin_a', 'super_admin');
select tests.create_user('newcomer');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('newcomer'), 'TEST newcomer');
select tests.add_factor('newcomer');
insert into public.settings_change_requests (setting, new_value, legal_reference, requested_by)
values ('lending_enabled', 'true', 'TEST resolution 1', tests.user_id('admin_a'));
select set_config('test.request_id', (select id::text from public.settings_change_requests), true);

-- Reads
select ok(tests.count_as('auditor', 'aal2', 'select count(*) from public.audit_logs') > 0, 'auditor reads the audit log');
select ok(tests.count_as('auditor', 'aal2', 'select count(*) from public.member_documents') > 0, 'auditor reads member documents');
select ok(tests.count_as('auditor', 'aal2', 'select count(*) from public.user_roles') > 0, 'auditor reads role grants');

select tests.authenticate_as('auditor', 'aal2');

-- Direct writes
select throws_ok($$insert into public.audit_logs (action, table_name, record_id) values ('insert', 'x', 'y')$$,
  '42501', null, 'auditor cannot insert audit rows');
select throws_ok($$update public.members set full_name = 'changed'$$, '42501', null, 'auditor cannot update members');
select throws_ok($$delete from public.consents$$, '42501', null, 'auditor cannot delete consents');
select throws_ok($$update public.organization_settings set lending_enabled = true$$, '42501', null,
  'auditor cannot update settings directly');

-- Administrative write functions
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('newcomer'), 'loan_officer', 'TEST grant'),
  '42501', null, 'auditor cannot grant roles');
select throws_ok(format('select public.revoke_role(%L, %L, %L)', tests.user_id('admin_a'), 'super_admin', 'TEST revoke'),
  '42501', null, 'auditor cannot revoke roles');
select throws_ok(format('select public.create_staff_profile(%L, %L, null)', tests.user_id('carol'), 'Carol'),
  '42501', null, 'auditor cannot add staff');
select throws_ok(format('select public.set_staff_active(%L, false, %L)', tests.user_id('admin_a'), 'TEST deactivation'),
  '42501', null, 'auditor cannot deactivate staff');
select throws_ok(format('select public.request_super_admin_change(%L, %L, %L)', tests.user_id('newcomer'), 'grant', 'TEST proposal'),
  '42501', null, 'auditor cannot propose super admin changes');
select throws_ok($$select public.request_setting_change('donations_enabled', 'true', 'TEST resolution 2')$$,
  '42501', null, 'auditor cannot propose settings changes');
select throws_ok($$select public.approve_setting_change(current_setting('test.request_id')::uuid, 'TEST approve')$$,
  '42501', null, 'auditor cannot approve settings changes');

reset role;
select * from finish();
rollback;
