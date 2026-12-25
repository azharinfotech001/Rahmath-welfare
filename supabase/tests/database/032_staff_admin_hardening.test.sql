-- Staff administration closes the gaps a stolen password or a careless grant would open: roles go
-- only to people with a verified authenticator, only super admins who can actually sign in count
-- as "the last one", auditors stay exclusive even outside grant_role(), and deactivation needs a
-- reason and removes every role for good.
begin;
select plan(12);

-- The demo seed has its own super admins; take them out of the picture for this transaction.
update public.staff_profiles set is_active = false
where user_id in (select user_id from public.user_roles where role = 'super_admin' and revoked_at is null);

select tests.create_user('admin_a');
select tests.make_staff('admin_a', 'super_admin');

-- Holds super admin but has never set up an authenticator, so cannot reach aal2.
select tests.create_user('no_factor_admin');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('no_factor_admin'), 'TEST no factor');
insert into public.user_roles (user_id, role, granted_by, reason)
values (tests.user_id('no_factor_admin'), 'super_admin', tests.user_id('admin_a'), 'TEST setup');

select tests.create_user('unenrolled');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('unenrolled'), 'TEST unenrolled');
select tests.create_user('half_enrolled');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('half_enrolled'), 'TEST half');
select tests.add_factor('half_enrolled', 'unverified');
select tests.create_user('enrolled');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('enrolled'), 'TEST enrolled');
select tests.add_factor('enrolled');

select tests.authenticate_as('admin_a', 'aal2');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('unenrolled'), 'loan_officer', 'TEST grant'),
  'P0001', 'Roles can only be granted to someone who has set up an authenticator app',
  'no role for someone without an authenticator');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('half_enrolled'), 'loan_officer', 'TEST grant'),
  'P0001', 'Roles can only be granted to someone who has set up an authenticator app',
  'an authenticator that was never verified does not count');
select lives_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('enrolled'), 'loan_officer', 'TEST grant'),
  'a verified authenticator is enough');
reset role;
select is(private.active_super_admin_count(null), 1,
  'a super admin who cannot sign in with MFA does not count towards keeping one');

-- Even a direct insert, as the table owner, cannot combine auditor with another role.
select throws_ok(
  format($$insert into public.user_roles (user_id, role, granted_by, reason) values (%L, 'auditor', %L, 'TEST mix')$$,
    tests.user_id('enrolled'), tests.user_id('admin_a')),
  '23P01', null, 'the database itself keeps auditors exclusive');

select tests.authenticate_as('admin_a', 'aal2');
select throws_ok(format('select public.set_staff_active(%L, false, %L)', tests.user_id('enrolled'), '  '),
  'P0001', 'Give a reason for changing staff status', 'deactivation needs a reason');
select lives_ok(format('select public.set_staff_active(%L, false, %L)', tests.user_id('enrolled'), 'TEST left the society'),
  'a super admin deactivates a staff member');
reset role;

select is((select count(*) from public.user_roles where user_id = tests.user_id('enrolled') and revoked_at is null),
  0::bigint, 'deactivation revokes every role');
select is((select revoke_reason from public.user_roles where user_id = tests.user_id('enrolled') and role = 'loan_officer'),
  'TEST left the society', 'the revocation carries the deactivation reason');

select tests.authenticate_as('admin_a', 'aal2');
select lives_ok(format('select public.set_staff_active(%L, true, %L)', tests.user_id('enrolled'), 'TEST rejoined'),
  'a super admin reactivates them');
reset role;

select is((select count(*) from public.user_roles where user_id = tests.user_id('enrolled') and revoked_at is null),
  0::bigint, 'reactivation brings back no roles; each must be granted again');
select is((select status_reason from public.staff_profiles where user_id = tests.user_id('enrolled')),
  'TEST rejoined', 'the staff profile records why its status last changed');

select * from finish();
rollback;
