-- Super admin is never granted or removed by one person (society decision, 2026-12-24): one super
-- admin proposes, a different one approves, and neither may be the person being changed. The first
-- two super admins come from a one-time bootstrap that no API role can call.
begin;
select plan(25);

-- The demo seed has its own super admins; take them out of the picture for this transaction.
update public.staff_profiles set is_active = false
where user_id in (select user_id from public.user_roles where role = 'super_admin' and revoked_at is null);

select tests.create_user('admin_a');
select tests.make_staff('admin_a', 'super_admin');
select tests.create_user('admin_b');
select tests.make_staff('admin_b', 'super_admin');
select tests.create_user('officer');
select tests.make_staff('officer', 'loan_officer');
select tests.create_user('candidate');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('candidate'), 'TEST candidate');
select tests.add_factor('candidate');
select tests.create_user('unenrolled');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('unenrolled'), 'TEST unenrolled');

-- No side doors: the one-person functions refuse super admin.
select tests.authenticate_as('admin_a', 'aal2');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('candidate'), 'super_admin', 'TEST grant'),
  'P0001', 'Super admin is granted and removed only through a request that a second super admin approves',
  'grant_role cannot make a super admin');
select throws_ok(format('select public.revoke_role(%L, %L, %L)', tests.user_id('admin_b'), 'super_admin', 'TEST revoke'),
  'P0001', 'Super admin is granted and removed only through a request that a second super admin approves',
  'revoke_role cannot remove a super admin');
select throws_ok(format('select public.set_staff_active(%L, false, %L)', tests.user_id('admin_b'), 'TEST deactivation'),
  'P0001', 'Remove their super admin role first; that needs a second super admin',
  'a super admin cannot be deactivated by one person');

-- Proposing.
select throws_ok(format('select public.request_super_admin_change(%L, %L, %L)', tests.user_id('unenrolled'), 'grant', 'TEST proposal'),
  'P0001', 'Roles can only be granted to someone who has set up an authenticator app',
  'a proposal for someone without an authenticator is refused at once');
select lives_ok(format('select public.request_super_admin_change(%L, %L, %L)', tests.user_id('candidate'), 'grant', 'TEST committee resolution 3'),
  'a super admin proposes a new super admin');
select throws_ok(format('select public.request_super_admin_change(%L, %L, %L)', tests.user_id('candidate'), 'grant', 'TEST again'),
  'P0001', 'A super admin change for this person is already waiting for approval', 'one pending proposal per person');
select set_config('test.grant_request', (select id::text from public.super_admin_change_requests where status = 'pending'), true);
select throws_ok($$select public.approve_super_admin_change(current_setting('test.grant_request')::uuid, 'TEST own approval')$$,
  '42501', 'A different super admin must approve this change', 'the proposer cannot approve their own proposal');
reset role;

select is((select count(*) from public.user_roles where user_id = tests.user_id('candidate') and revoked_at is null),
  0::bigint, 'nothing changes before approval');

select tests.authenticate_as('officer', 'aal2');
select throws_ok(format('select public.request_super_admin_change(%L, %L, %L)', tests.user_id('officer'), 'grant', 'TEST self'),
  '42501', null, 'a loan officer cannot propose super admin changes');
select throws_ok($$select public.approve_super_admin_change(current_setting('test.grant_request')::uuid, 'TEST approval')$$,
  '42501', null, 'a loan officer cannot approve them');
reset role;

select tests.authenticate_as('admin_b', 'aal1');
select throws_ok($$select public.approve_super_admin_change(current_setting('test.grant_request')::uuid, 'TEST approval')$$,
  '42501', null, 'approval needs MFA');
reset role;

select tests.authenticate_as('admin_b', 'aal2');
select lives_ok($$select public.approve_super_admin_change(current_setting('test.grant_request')::uuid, 'TEST approval')$$,
  'a second super admin approves');
reset role;

select is((select count(*) from public.user_roles
           where user_id = tests.user_id('candidate') and role = 'super_admin' and revoked_at is null),
  1::bigint, 'the approval grants super admin');
select results_eq(
  $$select status::text, requested_by, decided_by from public.super_admin_change_requests
    where id = current_setting('test.grant_request')::uuid$$,
  format($$values ('approved', %L::uuid, %L::uuid)$$, tests.user_id('admin_a'), tests.user_id('admin_b')),
  'the request records who proposed and who approved'
);
select throws_ok($$update public.super_admin_change_requests set reason = 'TEST rewritten'$$, 'P0001', null,
  'a decided request is final');

-- Removing a super admin: the person being removed cannot decide.
select tests.authenticate_as('admin_a', 'aal2');
select lives_ok(format('select public.request_super_admin_change(%L, %L, %L)', tests.user_id('admin_b'), 'revoke', 'TEST committee resolution 4'),
  'a super admin proposes removing another');
reset role;
select set_config('test.revoke_request', (select id::text from public.super_admin_change_requests where status = 'pending'), true);

select tests.authenticate_as('admin_b', 'aal2');
select throws_ok($$select public.approve_super_admin_change(current_setting('test.revoke_request')::uuid, 'TEST approval')$$,
  '42501', 'Nobody can decide a super admin change about themselves', 'the person being removed cannot approve it');
reset role;

select tests.authenticate_as('candidate', 'aal2');
select lives_ok($$select public.approve_super_admin_change(current_setting('test.revoke_request')::uuid, 'TEST approval')$$,
  'a third super admin approves the removal');
reset role;
select is((select count(*) from public.user_roles
           where user_id = tests.user_id('admin_b') and role = 'super_admin' and revoked_at is null),
  0::bigint, 'the approval removes super admin');

-- The proposer can withdraw a proposal.
select tests.authenticate_as('admin_a', 'aal2');
select public.request_super_admin_change(tests.user_id('candidate'), 'revoke', 'TEST committee resolution 5');
select lives_ok(
  $$select public.reject_super_admin_change(
      (select id from public.super_admin_change_requests where status = 'pending'), 'TEST withdrawn')$$,
  'the proposer withdraws their proposal');
reset role;

-- The last super admin who can sign in with MFA is still protected at approval time.
update auth.mfa_factors set status = 'unverified' where user_id = tests.user_id('admin_a');
select tests.create_user('no_factor_admin');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('no_factor_admin'), 'TEST no factor');
insert into public.user_roles (user_id, role, granted_by, reason)
values (tests.user_id('no_factor_admin'), 'super_admin', tests.user_id('admin_a'), 'TEST setup');
select tests.authenticate_as('admin_a', 'aal2');
select public.request_super_admin_change(tests.user_id('candidate'), 'revoke', 'TEST committee resolution 6');
reset role;
select tests.authenticate_as('no_factor_admin', 'aal2');
select throws_ok(
  $$select public.approve_super_admin_change(
      (select id from public.super_admin_change_requests where status = 'pending'), 'TEST approval')$$,
  'P0001', 'The last active super admin cannot be removed', 'approval cannot remove the last usable super admin');
reset role;

-- Bootstrap: only before any super admin has ever existed, and never through the API.
select ok(not has_function_privilege('authenticated', 'private.bootstrap_super_admins(uuid, text, uuid, text, text)', 'execute')
          and not has_function_privilege('service_role', 'private.bootstrap_super_admins(uuid, text, uuid, text, text)', 'execute'),
  'no API role can call the bootstrap');
select throws_ok(
  format($$select private.bootstrap_super_admins(%L, 'TEST one', %L, 'TEST two', 'TEST setup')$$,
    tests.user_id('candidate'), tests.user_id('officer')),
  'P0001', 'Super admins already exist; add more through request_super_admin_change', 'the bootstrap runs only once');

-- Simulate a fresh database (inside this transaction only) to see the bootstrap work.
set local session_replication_role = replica;
delete from public.super_admin_change_requests;
delete from public.user_roles;
set local session_replication_role = origin;
select tests.create_user('founder_one');
select tests.add_factor('founder_one');
select tests.create_user('founder_two');
select tests.add_factor('founder_two');
select lives_ok(
  format($$select private.bootstrap_super_admins(%L, 'TEST founder one', %L, 'TEST founder two', 'TEST committee resolution 1')$$,
    tests.user_id('founder_one'), tests.user_id('founder_two')),
  'the bootstrap creates the first two super admins');
select is((select count(*) from public.user_roles where role = 'super_admin' and revoked_at is null), 2::bigint,
  'exactly two super admins exist after the bootstrap');

select * from finish();
rollback;
