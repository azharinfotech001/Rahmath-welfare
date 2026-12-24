-- A member sees their own records and nothing of anyone else's, in every member-readable table,
-- in storage, and through RPCs.
begin;
select plan(21);

select tests.make_member('alice');
select tests.make_member('bob');

-- Each pair: Alice reads her own row and none of Bob's.
select is(tests.count_as('alice', 'aal1', $$select count(*) from public.profiles where id = tests.user_id('alice')$$), 1::bigint, 'profiles: own row visible');
select is(tests.count_as('alice', 'aal1', $$select count(*) from public.profiles where id <> tests.user_id('alice')$$), 0::bigint, 'profiles: no other row visible');

select is(tests.count_as('alice', 'aal1', $$select count(*) from public.members where user_id = tests.user_id('alice')$$), 1::bigint, 'members: own row visible');
select is(tests.count_as('alice', 'aal1', $$select count(*) from public.members where user_id <> tests.user_id('alice')$$), 0::bigint, 'members: no other row visible');

select is(tests.count_as('alice', 'aal1', $$select count(*) from public.membership_applications where applicant_id = tests.user_id('alice')$$), 1::bigint, 'applications: own row visible');
select is(tests.count_as('alice', 'aal1', $$select count(*) from public.membership_applications where applicant_id <> tests.user_id('alice')$$), 0::bigint, 'applications: no other row visible');

select is(tests.count_as('alice', 'aal1', $$select count(*) from public.memberships$$), 1::bigint, 'memberships: only own row visible');

select is(tests.count_as('alice', 'aal1', $$select count(*) from public.member_documents where owner_id = tests.user_id('alice')$$), 1::bigint, 'documents: own row visible');
select is(tests.count_as('alice', 'aal1', $$select count(*) from public.member_documents where owner_id <> tests.user_id('alice')$$), 0::bigint, 'documents: no other row visible');

select is(tests.count_as('alice', 'aal1', $$select count(*) from storage.objects where bucket_id = 'member-documents' and name like tests.user_id('alice') || '/%'$$), 1::bigint, 'storage: own file visible');
select is(tests.count_as('alice', 'aal1', $$select count(*) from storage.objects where bucket_id = 'member-documents' and name not like tests.user_id('alice') || '/%'$$), 0::bigint, 'storage: no other file visible');

select is(tests.count_as('alice', 'aal1', $$select count(*) from public.consents where user_id = tests.user_id('alice')$$), 1::bigint, 'consents: own row visible');
select is(tests.count_as('alice', 'aal1', $$select count(*) from public.consents where user_id <> tests.user_id('alice')$$), 0::bigint, 'consents: no other row visible');

select is(tests.count_as('alice', 'aal1', $$select count(*) from public.notification_outbox where recipient_id = tests.user_id('alice')$$), 1::bigint, 'notifications: own message visible');
select is(tests.count_as('alice', 'aal1', $$select count(*) from public.notification_outbox where recipient_id <> tests.user_id('alice')$$), 0::bigint, 'notifications: no other message visible');

-- A member with no staff role sees no staff data, even at aal2.
select is(tests.count_as('alice', 'aal2', $$select count(*) from public.user_roles$$), 0::bigint, 'a member sees no role grants');
select is(tests.count_as('alice', 'aal2', $$select count(*) from public.audit_logs$$), 0::bigint, 'a member sees no audit log');

-- RPCs act only on the caller's own records. Bob's notification id is read as postgres, because
-- Alice cannot see it.
select set_config('test.bob_note',
  (select id::text from public.notification_outbox where recipient_id = tests.user_id('bob')), true);
select tests.authenticate_as('alice');
select lives_ok(
  $$select public.mark_notification_read(current_setting('test.bob_note')::uuid)$$,
  'marking someone else''s notification as read is silently ignored'
);
reset role;
select is(
  (select read_at from public.notification_outbox where recipient_id = tests.user_id('bob')),
  null::timestamptz,
  'the other member''s notification is still unread'
);

select tests.authenticate_as('alice');
select lives_ok($$select public.update_my_profile('Alice', 'ur')$$, 'a member can update their own profile');
reset role;
select is(
  (select display_name from public.profiles where id = tests.user_id('bob')),
  null::text,
  'update_my_profile changes only the caller''s profile'
);

select * from finish();
rollback;
