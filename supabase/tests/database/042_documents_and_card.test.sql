-- Phase 3 documents and membership card (spec section 2, S14):
-- * applicants add and remove their own documents only while the application is open to them;
-- * staff open a document only through log_document_access(), which records who opened what;
-- * the card's QR token reveals the member ID, first name and whether the membership is active,
--   only to the server (service_role), and only within the rate limit.
begin;
select plan(32);

select tests.create_user('applicant', '919000000201');
select tests.create_user('other', '919000000202');
select tests.create_user('officer');
select tests.make_staff('officer', 'membership_officer');
select tests.create_user('loan_officer');
select tests.make_staff('loan_officer', 'loan_officer');

select tests.authenticate_as('applicant');
select set_config('test.application',
  public.save_membership_application('TEST Ayesha Begum', date '1991-03-03', 'TEST street', 'Karimnagar', '505001',
    'TEST tailor', null)::text, true);
select set_config('test.doc',
  public.add_application_document(current_setting('test.application')::uuid, 'identity_proof', 'application/pdf',
    1024, repeat('a', 64))::text, true);

select tests.authenticate_as('other');
select throws_ok(
  format($$select public.add_application_document(%L, 'other', 'application/pdf', 10, repeat('b', 64))$$,
    current_setting('test.application')),
  'P0001', 'There is no open application of yours with that id', 'nobody adds documents to someone else''s application');
select throws_ok(format('select public.remove_application_document(%L)', current_setting('test.doc')),
  'P0001', 'There is no removable document of yours with that id', 'nobody removes someone else''s document');

select tests.authenticate_as('applicant');
select throws_ok(
  format($$select public.add_application_document(%L, 'other', 'application/x-msdownload', 10, repeat('b', 64))$$,
    current_setting('test.application')),
  'P0001', 'Only JPEG, PNG and PDF files can be uploaded', 'only the three file types are accepted');
select throws_ok(
  format($$select public.add_application_document(%L, 'other', 'application/pdf', 5242881, repeat('b', 64))$$,
    current_setting('test.application')),
  'P0001', 'Files must be 5 MB or smaller', 'files over 5 MiB are refused');
select is((select storage_path from public.member_documents where id = current_setting('test.doc')::uuid),
  tests.user_id('applicant') || '/' || current_setting('test.doc'), 'the storage path holds ids only');

select set_config('test.spare',
  public.add_application_document(current_setting('test.application')::uuid, 'photo', 'image/jpeg', 2048,
    repeat('c', 64))::text, true);
select lives_ok(format('select public.remove_application_document(%L)', current_setting('test.spare')),
  'the applicant removes a document from a draft');
select is((select count(*)::int from public.member_documents where id = current_setting('test.spare')::uuid), 0,
  'the removed document is gone');

-- Staff read files only through the logged path.
select tests.as_service_role();
select throws_ok(format('select public.confirm_document_upload(%L)', current_setting('test.doc')),
  'P0001', 'There is no stored, unconfirmed file for that document', 'an upload is confirmed only once the file is stored');
reset role;
insert into storage.objects (bucket_id, name)
values ('member-documents', tests.user_id('applicant') || '/' || current_setting('test.doc'));
select tests.authenticate_as('applicant');
select throws_ok(format('select public.confirm_document_upload(%L)', current_setting('test.doc')),
  '42501', null, 'applicants cannot mark their own uploads as checked');
select tests.as_service_role();
select lives_ok(format('select public.confirm_document_upload(%L)', current_setting('test.doc')),
  'the server confirms the stored, checked file');
select tests.authenticate_as('applicant');
select public.submit_membership_application(current_setting('test.application')::uuid, 'draft-2026-12-25', 'en');
select is((select count(*)::int from storage.objects where bucket_id = 'member-documents'), 1,
  'the applicant can read their own file');

select tests.authenticate_as('officer', 'aal2');
select is((select count(*)::int from storage.objects where bucket_id = 'member-documents'), 0,
  'staff cannot read the bucket directly');
select is(public.log_document_access(current_setting('test.doc')::uuid),
  tests.user_id('applicant') || '/' || current_setting('test.doc'),
  'log_document_access returns the path for the server to read');
select tests.authenticate_as('loan_officer', 'aal2');
select throws_ok(format('select public.log_document_access(%L)', current_setting('test.doc')),
  '42501', 'Only membership staff signed in with MFA can open member documents',
  'a loan officer cannot open member documents');
select tests.authenticate_as('officer', 'aal1');
select throws_ok(format('select public.log_document_access(%L)', current_setting('test.doc')),
  '42501', 'Only membership staff signed in with MFA can open member documents',
  'staff without MFA cannot open member documents');
reset role;
select is((select count(*)::int from public.document_access_log
           where document_id = current_setting('test.doc')::uuid and accessed_by = tests.user_id('officer')),
  1, 'each opening is logged with who opened it');
select throws_ok($$delete from public.document_access_log$$, 'P0001', null, 'the access log cannot be edited');

-- Approval issues a card --------------------------------------------------------------------------

select tests.authenticate_as('officer', 'aal2');
select public.review_member_document(current_setting('test.doc')::uuid, 'verified', null);
select public.approve_membership_application(current_setting('test.application')::uuid);

select tests.authenticate_as('applicant');
select set_config('test.token', (select card_token from public.my_membership_card()), true);
select matches(current_setting('test.token'), '^[0-9a-f]{32}$', 'the card token is 128 random bits in hex');
select is((select member_no || ' ' || membership_status::text from public.my_membership_card()),
  (select member_no from public.members where user_id = tests.user_id('applicant')) || ' active',
  'the member reads their own card');
select tests.authenticate_as('other');
select is((select count(*)::int from public.my_membership_card()), 0, 'someone else gets no card');

select tests.authenticate_as('applicant');
select throws_ok(format($$select * from public.verify_member_card(%L, %L)$$, current_setting('test.token'), 'k'),
  '42501', null, 'signed-in users cannot call the verification function');
select tests.as_anon();
select throws_ok(format($$select * from public.verify_member_card(%L, %L)$$, current_setting('test.token'), 'k'),
  '42501', null, 'anonymous callers cannot call the verification function');

reset role;
select set_config('test.member_no', (select member_no from public.members where user_id = tests.user_id('applicant')), true);
select tests.as_service_role();
select is((select outcome || ' ' || member_no || ' ' || first_name || ' ' || is_active::text
           from public.verify_member_card(current_setting('test.token'), 'client-1')),
  'found ' || current_setting('test.member_no') || ' TEST true',
  'a scan shows the member ID, the first name and that the membership is active');
select is((select outcome || ' ' || coalesce(member_no, '-') from public.verify_member_card(repeat('0', 32), 'client-1')),
  'not_found -', 'an unknown token reveals nothing');
select is((select outcome from public.verify_member_card('<script>', 'client-1')),
  'not_found', 'a malformed token reveals nothing');

reset role;
update public.memberships set status = 'suspended', status_reason = 'TEST suspended'
where member_id = (select id from public.members where user_id = tests.user_id('applicant'));
select tests.as_service_role();
select is((select is_active from public.verify_member_card(current_setting('test.token'), 'client-1')),
  false, 'after suspension the card shows "not active"');

-- Thirty scans per client per ten minutes; then the client is refused until the window passes.
select is((select count(*)::int from generate_series(1, 26) as s
           -- The argument mentions s, so the function runs once per row instead of once in all.
           cross join lateral public.verify_member_card(current_setting('test.token') || left(s::text, 0), 'client-1') v
           where v.outcome = 'found'),
  26, 'scans within the limit are answered');
select is((select outcome from public.verify_member_card(current_setting('test.token'), 'client-1')),
  'rate_limited', 'the 31st scan in the window is refused');
select is((select outcome from public.verify_member_card(current_setting('test.token'), 'client-2')),
  'found', 'other clients are not affected');

reset role;
-- Names are tidied before they are stored, so the QR page can never show more than the first name.
select is(private.tidy_text(E'Ayesha\u00a0\tBegum\u2009 '), 'Ayesha Begum', 'every kind of space collapses to one');
select tests.authenticate_as('other');
select public.save_membership_application(E'Fatima\u00a0Bi', date '1980-01-01', 'TEST street', 'Hyderabad', '500001',
  'TEST teacher', null);
select throws_ok(
  $$select public.save_membership_application(E'Fatima\u0007 Bi', date '1980-01-01', 'TEST street', 'Hyderabad', '500001',
    'TEST teacher', null)$$,
  'P0001', 'Remove the special characters from your details', 'control characters are refused');
reset role;
select is((select full_name from public.membership_applications where applicant_id = tests.user_id('other')),
  'Fatima Bi', 'the stored name has an ordinary space');

select * from finish();
rollback;
