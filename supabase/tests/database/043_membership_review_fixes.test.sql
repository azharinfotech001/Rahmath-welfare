-- Phase 3 review fixes:
-- * staff open an applicant's documents only once the application has been submitted, so nothing
--   is read (or logged as read) while the applicant is still drafting it;
-- * membership staff see the names of the colleagues who acted on a record, through a lookup
--   that gives names only, instead of the staff profiles that officers cannot read.
begin;
select plan(15);

select tests.create_user('applicant', '919000000301');
select tests.create_user('officer');
select tests.make_staff('officer', 'membership_officer');
select tests.create_user('admin');
select tests.make_staff('admin', 'society_admin');
select tests.create_user('loan_officer');
select tests.make_staff('loan_officer', 'loan_officer');

select tests.authenticate_as('applicant');
select set_config('test.application',
  public.save_membership_application('TEST Ayesha Begum', date '1991-03-03', 'TEST street', 'Karimnagar', '505001',
    'TEST tailor', null)::text, true);
select set_config('test.doc',
  public.add_application_document(current_setting('test.application')::uuid, 'identity_proof', 'application/pdf',
    1024, repeat('a', 64))::text, true);
select tests.store_document(current_setting('test.doc')::uuid);

-- Documents of a draft ----------------------------------------------------------------------------

select tests.authenticate_as('officer', 'aal2');
select throws_ok(format('select public.log_document_access(%L)', current_setting('test.doc')),
  'P0001', 'There is no submitted document with that id', 'staff cannot open a document while the application is a draft');
reset role;
select is((select count(*)::int from public.document_access_log where document_id = current_setting('test.doc')::uuid),
  0, 'a refused opening is not logged as a reading');

select tests.authenticate_as('applicant');
select public.submit_membership_application(current_setting('test.application')::uuid, 'draft-2026-12-25', 'en');
select tests.authenticate_as('officer', 'aal2');
select lives_ok(format('select public.log_document_access(%L)', current_setting('test.doc')),
  'once submitted, the document can be opened');
reset role;
select is((select count(*)::int from public.document_access_log where document_id = current_setting('test.doc')::uuid),
  1, 'and the opening is logged');

-- While the officer waits for information, the applicant may add files, and the officer still
-- needs to see what was sent: the documents stay openable.
select public.start_membership_review(current_setting('test.application')::uuid);
select public.request_membership_information(current_setting('test.application')::uuid, 'TEST please add a photo');
select lives_ok(format('select public.log_document_access(%L)', current_setting('test.doc')),
  'documents stay openable while the applicant is asked for more information');

-- A document attached to no application (a member's later upload) is not held back.
reset role;
insert into public.member_documents (id, owner_id, kind, storage_path, mime_type, size_bytes, sha256, uploaded_at)
select d, tests.user_id('applicant'), 'other', tests.user_id('applicant') || '/' || d, 'application/pdf', 10,
       repeat('d', 64), now()
from (select gen_random_uuid() as d) g
returning set_config('test.loose_doc', id::text, true);
select tests.authenticate_as('officer', 'aal2');
select lives_ok(format('select public.log_document_access(%L)', current_setting('test.loose_doc')),
  'a document outside any application can be opened');

-- Colleagues' names -------------------------------------------------------------------------------

select tests.authenticate_as('officer', 'aal2');
select is((select count(*)::int from public.staff_profiles where user_id = tests.user_id('admin')), 0,
  'officers still cannot read other staff profiles');
select is((select full_name from public.staff_names(array[tests.user_id('admin')])), 'TEST admin',
  'an officer sees the name of a colleague who acted on a record');
select is((select count(*)::int from public.staff_names(array[tests.user_id('applicant'), tests.user_id('admin')])), 1,
  'people without a staff profile are left out');
select is((select count(*)::int from public.staff_names(array[]::uuid[])), 0, 'no ids, no names');
select throws_ok(
  $$select * from public.staff_names((select array_agg(gen_random_uuid()) from generate_series(1, 201)))$$,
  'P0001', 'Ask for at most 200 names at a time', 'the lookup is bounded');

select tests.authenticate_as('officer', 'aal1');
select throws_ok(format('select * from public.staff_names(array[%L]::uuid[])', tests.user_id('admin')),
  '42501', 'Only membership staff signed in with MFA can see staff names', 'staff without MFA get no names');
select tests.authenticate_as('loan_officer', 'aal2');
select throws_ok(format('select * from public.staff_names(array[%L]::uuid[])', tests.user_id('admin')),
  '42501', 'Only membership staff signed in with MFA can see staff names', 'other staff roles get no names');
select tests.authenticate_as('applicant');
select throws_ok(format('select * from public.staff_names(array[%L]::uuid[])', tests.user_id('admin')),
  '42501', 'Only membership staff signed in with MFA can see staff names', 'members get no names');
select tests.as_anon();
select throws_ok(format('select * from public.staff_names(array[%L]::uuid[])', tests.user_id('admin')),
  '42501', null, 'anonymous callers cannot call the lookup');

select * from finish();
rollback;
