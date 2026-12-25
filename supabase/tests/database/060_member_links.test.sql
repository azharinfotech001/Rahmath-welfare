-- Member records that point at each other always belong to the same person, so money posted
-- against a member in later phases can never land on someone else's application or documents.
begin;
select plan(7);

select tests.make_member('carol');
select tests.make_member('dave');
select tests.create_user('erin');
select set_config('test.carol_member', (select id::text from public.members where user_id = tests.user_id('carol')), true);
select set_config('test.carol_application',
  (select id::text from public.membership_applications where applicant_id = tests.user_id('carol')), true);
select set_config('test.dave_member', (select id::text from public.members where user_id = tests.user_id('dave')), true);

select throws_ok(
  format($$insert into public.membership_applications (reference, applicant_id, status, full_name, submitted_at,
           reviewed_by, reviewed_at, member_id, mobile_number)
         values ('RWS-A-2026-900001', %L, 'approved', 'TEST dave', now(), %L, now(), %L, '+919000900001')$$,
    tests.user_id('dave'), tests.user_id('fixture_officer'), current_setting('test.carol_member')),
  '23503', null, 'an application cannot point at another person''s member record');

select throws_ok(
  format($$insert into public.memberships (member_id, application_id, status, started_on, ended_on, approved_by)
         values (%L, %L, 'exited', current_date, current_date, %L)$$,
    current_setting('test.dave_member'), current_setting('test.carol_application'), tests.user_id('fixture_officer')),
  '23503', null, 'a membership cannot rest on another person''s application');

select throws_ok(
  format($$insert into public.member_documents (id, owner_id, application_id, kind, storage_path, mime_type, size_bytes, sha256)
         values ('00000000-0000-4000-8000-000000000060', %L, %L, 'address_proof',
                 %L || '/00000000-0000-4000-8000-000000000060', 'application/pdf', 10, repeat('b', 64))$$,
    tests.user_id('dave'), current_setting('test.carol_application'), tests.user_id('dave')),
  '23503', null, 'a document cannot be attached to another person''s application');

select throws_ok(
  format($$insert into public.membership_applications (reference, applicant_id, status, full_name, submitted_at, mobile_number)
         values ('RWS-A-2026-900002', %L, 'rejected', 'TEST erin', now(), '+919000900002')$$, tests.user_id('erin')),
  '23514', null, 'a decided application always names its reviewer');

select throws_ok(
  format($$insert into public.memberships (member_id, status, started_on, ended_on, approved_by)
         values (%L, 'exited', current_date, current_date, %L)$$,
    current_setting('test.dave_member'), tests.user_id('dave')),
  'P0001', 'A member cannot approve their own membership', 'nobody approves their own membership');

insert into public.membership_applications (applicant_id, full_name) values (tests.user_id('erin'), 'TEST erin');
select lives_ok(
  format($$update public.membership_applications set status = 'withdrawn' where applicant_id = %L$$, tests.user_id('erin')),
  'an applicant can withdraw a draft that was never submitted');

select is(tests.count_as('carol', 'aal1', $$select count(*) from public.member_directory()$$), 0::bigint,
  'members cannot list other members through the staff directory');

select * from finish();
rollback;
