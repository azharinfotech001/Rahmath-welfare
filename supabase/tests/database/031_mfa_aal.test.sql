-- A staff role counts only after MFA (aal2). At aal1 the same person is treated as having no
-- staff role; a deactivated staff profile counts as no role at any level.
begin;
select plan(9);

select tests.make_member('carol');
select tests.create_user('admin_a');
select tests.make_staff('admin_a', 'super_admin');
select tests.create_user('admin_b');
select tests.make_staff('admin_b', 'super_admin');
select tests.create_user('newcomer');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('newcomer'), 'TEST newcomer');
select tests.add_factor('newcomer');

select tests.authenticate_as('admin_a', 'aal1');
select is((select private.has_role('super_admin')), false, 'at aal1 a super admin has no super admin role');
select is((select private.is_staff()), false, 'at aal1 a super admin is not staff');
reset role;

select is(tests.count_as('admin_a', 'aal1', $$select count(*) from public.members where user_id = tests.user_id('carol')$$), 0::bigint,
  'at aal1 staff see no member records');
select is(tests.count_as('admin_a', 'aal1', $$select count(*) from public.audit_logs$$), 0::bigint,
  'at aal1 staff see no audit log');
select is(tests.count_as('admin_a', 'aal2', $$select count(*) from public.members where user_id = tests.user_id('carol')$$), 1::bigint,
  'at aal2 the same super admin sees member records');

select tests.authenticate_as('admin_a', 'aal1');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('newcomer'), 'loan_officer', 'TEST grant'),
  '42501', null, 'at aal1 a super admin cannot grant roles');
reset role;

-- A missing aal claim counts as no MFA.
select set_config('request.jwt.claims', json_build_object('sub', tests.user_id('admin_a'), 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select private.is_staff()), false, 'without an aal claim a super admin is not staff');
reset role;

-- Deactivating a staff profile removes every role at once, even at aal2.
select tests.create_user('officer');
select tests.make_staff('officer', 'membership_officer');
select tests.authenticate_as('admin_b', 'aal2');
select lives_ok(format('select public.set_staff_active(%L, false, %L)', tests.user_id('officer'), 'TEST deactivation'),
  'a super admin deactivates a membership officer');
reset role;
select is(tests.count_as('officer', 'aal2', $$select count(*) from public.members where user_id = tests.user_id('carol')$$), 0::bigint,
  'a deactivated staff member sees no member records, even at aal2');

select * from finish();
rollback;
