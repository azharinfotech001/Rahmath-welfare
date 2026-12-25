-- Nobody gains a role except by a super admin's grant: no direct writes, no self-grant, no
-- auditor role mixing, and the last super admin can never be removed.
begin;
select plan(18);

-- The demo seed has its own super admins. Deactivate them inside this transaction so admin_a
-- really is the last active super admin.
update public.staff_profiles set is_active = false
where user_id in (select user_id from public.user_roles where role = 'super_admin' and revoked_at is null);

select tests.create_user('member');
select tests.create_user('officer');
select tests.make_staff('officer', 'loan_officer');
select tests.create_user('admin_a');
select tests.make_staff('admin_a', 'super_admin');
select tests.create_user('newcomer');
insert into public.staff_profiles (user_id, full_name) values (tests.user_id('newcomer'), 'TEST newcomer');
select tests.add_factor('newcomer');

-- Direct writes to role tables fail for everyone signed in.
select tests.authenticate_as('member', 'aal2');
select throws_ok(format($$insert into public.user_roles (user_id, role, granted_by, reason) values (%L, 'super_admin', %L, 'self')$$,
  tests.user_id('member'), tests.user_id('member')), '42501', null, 'a member cannot insert a role grant');
select throws_ok($$update public.user_roles set role = 'super_admin'$$, '42501', null, 'a member cannot edit role grants');
select throws_ok($$insert into public.roles (code, name, description) values ('auditor', 'x', 'y')$$, '42501', null,
  'a member cannot add roles');
select throws_ok($$update public.profiles set display_name = 'x'$$, '42501', null,
  'a member cannot edit profiles directly');
select lives_ok($$select public.update_my_profile('Promoted', 'en')$$, 'a member can still edit their own display name');
select is((select private.is_staff()), false, 'editing a profile grants no staff role');
reset role;

-- Staff who are not super admins cannot grant.
select tests.authenticate_as('officer', 'aal2');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('officer'), 'super_admin', 'TEST self'),
  '42501', null, 'a loan officer cannot grant roles, even to themselves');
reset role;

-- Super admin rules.
select tests.authenticate_as('admin_a', 'aal2');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('admin_a'), 'auditor', 'TEST self'),
  '42501', 'You cannot grant a role to yourself', 'a super admin cannot grant a role to themselves');
select throws_ok(format('select public.revoke_role(%L, %L, %L)', tests.user_id('admin_a'), 'super_admin', 'TEST leave'),
  'P0001', 'Super admin is granted and removed only through a request that a second super admin approves', 'a super admin cannot drop the role alone (see 033)');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('member'), 'loan_officer', 'TEST grant'),
  'P0001', 'Roles can only be granted to someone with an active staff profile', 'roles go only to staff profiles');

select lives_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('newcomer'), 'auditor', 'TEST grant'),
  'a super admin grants the auditor role to a new staff member');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('newcomer'), 'finance_officer', 'TEST grant'),
  'P0001', 'An auditor cannot hold any other role', 'an auditor cannot also be a finance officer');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('officer'), 'auditor', 'TEST grant'),
  'P0001', 'An auditor cannot hold any other role', 'an operational staff member cannot also be an auditor');

-- Other roles are granted and revoked by one super admin; super admin itself needs two (033).
select lives_ok(format('select public.revoke_role(%L, %L, %L)', tests.user_id('newcomer'), 'auditor', 'TEST revoke'),
  'a super admin revokes a role');
select throws_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('newcomer'), 'super_admin', 'TEST second admin'),
  'P0001', 'Super admin is granted and removed only through a request that a second super admin approves', 'one super admin cannot create another');
select lives_ok(format('select public.grant_role(%L, %L, %L)', tests.user_id('newcomer'), 'society_admin', 'TEST grant'),
  'a super admin grants an ordinary staff role');
reset role;

select tests.authenticate_as('admin_a', 'aal2');
select throws_ok(format('select public.set_staff_active(%L, false, %L)', tests.user_id('admin_a'), 'TEST deactivation'),
  '42501', 'You cannot change your own staff status', 'nobody can deactivate themselves');
reset role;

-- History is kept even against the table owner.
select throws_ok($$delete from public.user_roles$$, 'P0001', 'Role grants are never deleted; revoke them instead',
  'role grants cannot be deleted, even by the owner');

select * from finish();
rollback;
