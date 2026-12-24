-- ADR-0004: the financial model and feature flags start safe, and change only when one super admin
-- proposes (citing a legal reference) and a different super admin approves.
begin;
select plan(19);

select tests.create_user('admin_a');
select tests.make_staff('admin_a', 'super_admin');
select tests.create_user('admin_b');
select tests.make_staff('admin_b', 'super_admin');
select tests.create_user('officer');
select tests.make_staff('officer', 'finance_officer');

select results_eq(
  $$select financial_model::text, lending_enabled, donations_enabled, offline_cash_enabled, foreign_donations_enabled
    from public.organization_settings$$,
  $$values ('contributions_only', false, false, false, false)$$,
  'settings start as contributions only with every feature off'
);
select throws_ok($$insert into public.organization_settings (id) values (2)$$, 'P0001', null,
  'there is only ever one settings row');

select tests.authenticate_as('officer', 'aal2');
select throws_ok($$select public.request_setting_change('lending_enabled', 'true', 'TEST resolution 1')$$,
  '42501', null, 'a finance officer cannot propose a settings change');
reset role;

select tests.authenticate_as('admin_a', 'aal2');
select throws_ok($$select public.request_setting_change('lending_enabled', 'false', 'TEST resolution 1')$$,
  'P0001', 'The setting already has that value', 'a change to the current value is refused');
select throws_ok($$select public.request_setting_change('lending_enabled', 'true', 'x')$$,
  '23514', null, 'a change needs a real legal reference');
select lives_ok($$select public.request_setting_change('lending_enabled', 'true', 'TEST committee resolution 7')$$,
  'a super admin proposes switching lending on');
select set_config('test.request_id', (select id::text from public.settings_change_requests where status = 'pending'), true);
select throws_ok($$select public.request_setting_change('lending_enabled', 'true', 'TEST committee resolution 8')$$,
  'P0001', 'A change to this setting is already waiting for approval', 'only one pending change per setting');
select throws_ok($$select public.approve_setting_change(current_setting('test.request_id')::uuid, 'TEST own approval')$$,
  '42501', 'A different super admin must approve this change', 'the proposer cannot approve their own change');
reset role;

select is((select lending_enabled from public.organization_settings), false, 'nothing changes before approval');

select tests.authenticate_as('admin_b', 'aal1');
select throws_ok($$select public.approve_setting_change(current_setting('test.request_id')::uuid, 'TEST approval')$$,
  '42501', null, 'approval needs MFA');
reset role;

select tests.authenticate_as('admin_b', 'aal2');
select lives_ok($$select public.approve_setting_change(current_setting('test.request_id')::uuid, 'TEST approval')$$,
  'a second super admin approves');
reset role;

select is((select lending_enabled from public.organization_settings), true, 'the change applies on approval');
select is((select last_change_request_id::text from public.organization_settings), current_setting('test.request_id'),
  'the settings row records which request changed it');
select throws_ok($$update public.settings_change_requests set legal_reference = 'TEST rewritten'$$,
  'P0001', 'A decided settings change request cannot be changed or deleted', 'a decided request is final');
select ok(
  exists (select 1 from public.audit_logs
          where table_name = 'public.organization_settings' and action = 'update'
            and new_values ->> 'lending_enabled' = 'true'
            and new_values ->> 'last_change_request_id' = current_setting('test.request_id')),
  'the audit log records the change and the request behind it'
);

-- Feature checks fail closed: anything that is not a known flag counts as off.
select is(private.feature_enabled(null), false, 'a missing feature name counts as off');
select is(private.feature_enabled('financial_model'), false, 'the financial model is not an on/off feature');

-- A proposal from someone who has since lost the super admin role cannot be approved.
select tests.authenticate_as('admin_a', 'aal2');
select public.request_setting_change('donations_enabled', 'true', 'TEST committee resolution 9');
reset role;
select set_config('test.stale_request', (select id::text from public.settings_change_requests
  where status = 'pending' and setting = 'donations_enabled'), true);
update public.user_roles set revoked_at = now(), revoked_by = tests.user_id('admin_b'), revoke_reason = 'TEST removed'
where user_id = tests.user_id('admin_a') and role = 'super_admin';

select tests.authenticate_as('admin_b', 'aal2');
select throws_ok($$select public.approve_setting_change(current_setting('test.stale_request')::uuid, 'TEST approval')$$,
  'P0001', 'The person who proposed this change is no longer an active super admin',
  'a proposal from a removed super admin cannot be approved');
select lives_ok($$select public.reject_setting_change(current_setting('test.stale_request')::uuid, 'TEST proposer removed')$$,
  'it can still be rejected');
reset role;

select * from finish();
rollback;
