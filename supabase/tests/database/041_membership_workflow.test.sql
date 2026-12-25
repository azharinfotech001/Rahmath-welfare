-- Phase 3 membership workflow (spec section 2): an applicant signed in with a mobile number saves
-- a draft, uploads an identity document and submits; a membership officer reviews, approves or
-- rejects. Status changes happen only through these functions, each leaves an event with its actor
-- (and reason where one is required), and nobody acts on their own application.
begin;
select plan(54);

select tests.create_user('applicant', '919000000101');
select tests.create_user('second_applicant', '919000000102');
select tests.create_user('young', '919000000103');
select tests.create_user('officer');
select tests.make_staff('officer', 'membership_officer');
select tests.create_user('officer_applicant', '919000000104');
select tests.make_staff('officer_applicant', 'membership_officer');
select tests.create_user('loan_officer');
select tests.make_staff('loan_officer', 'loan_officer');
select tests.create_user('society_admin');
select tests.make_staff('society_admin', 'society_admin');

-- Saving a draft --------------------------------------------------------------------------------

select tests.authenticate_as('officer', 'aal2');
select throws_ok(
  $$select public.save_membership_application('TEST Officer', date '1990-01-01', 'TEST street', 'Karimnagar',
    '505001', 'TEST occupation', null)$$,
  'P0001', 'Membership applications are made from an account signed in with a mobile number',
  'an account without a mobile number cannot apply');

select tests.authenticate_as('applicant');
select throws_ok(
  $$select public.save_membership_application('TEST Applicant', date '1990-01-01', 'TEST street', 'Guntur',
    '505001', 'TEST occupation', null)$$,
  'P0001', 'Choose a district in Telangana', 'the district must be in Telangana');
select throws_ok(
  $$select public.save_membership_application('TEST Applicant', date '1990-01-01', 'TEST street', 'Karimnagar',
    '110001', 'TEST occupation', null)$$,
  'P0001', 'Enter a Telangana PIN code (it starts with 50)', 'the PIN code must be in Telangana');
select throws_ok(
  $$select public.save_membership_application('TEST Applicant', date '1990-01-01', 'TEST street', 'Karimnagar',
    '505001', 'TEST occupation', 'not-an-email')$$,
  'P0001', 'Enter a valid email address, or leave it empty', 'an email, when given, must look like one');

select lives_ok(
  $$select set_config('test.application',
    public.save_membership_application('TEST Applicant', date '1990-01-01', 'TEST street', 'Karimnagar',
      '505001', 'TEST occupation', null)::text, true)$$,
  'an applicant saves a draft');
select is(
  public.save_membership_application('TEST Applicant Renamed', date '1990-01-01', 'TEST street', 'Karimnagar',
    '505001', 'TEST occupation', 'applicant@example.com')::text,
  current_setting('test.application'),
  'saving again updates the same open application');

reset role;
select is((select status::text || ' ' || full_name || ' ' || coalesce(reference, 'none')
           from public.membership_applications where id = current_setting('test.application')::uuid),
  'draft TEST Applicant Renamed none', 'a draft has no reference yet');
select throws_ok(
  format($$insert into public.membership_applications (applicant_id, full_name) values (%L, 'TEST second')$$,
    tests.user_id('applicant')),
  '23505', null, 'one open application per mobile number');

select tests.authenticate_as('applicant');
select throws_ok(
  format($$update public.membership_applications set status = 'approved' where id = %L$$,
    current_setting('test.application')),
  '42501', null, 'the applicant cannot change the status directly');

-- Submitting --------------------------------------------------------------------------------------

select throws_ok(
  format($$select public.submit_membership_application(%L, 'draft-2026-12-25', 'en')$$,
    current_setting('test.application')),
  'P0001', 'Upload at least one identity document before you submit',
  'an application needs an identity document');

select lives_ok(
  format($$select set_config('test.identity_doc',
    public.add_application_document(%L, 'identity_proof', 'application/pdf', 2048, repeat('c', 64))::text, true)$$,
    current_setting('test.application')),
  'the applicant attaches an identity document');
select throws_ok(
  format($$select public.submit_membership_application(%L, 'draft-2026-12-25', 'en')$$,
    current_setting('test.application')),
  'P0001', 'A document upload did not finish. Remove it and upload it again',
  'a document whose file was never stored blocks submission');
select tests.store_document(current_setting('test.identity_doc')::uuid);
select throws_ok(
  format($$select public.submit_membership_application(%L, 'draft-2026-01-01', 'en')$$,
    current_setting('test.application')),
  'P0001', 'The consent text has changed. Read it again and agree to the current version',
  'consent must be given to the current notice version');

select matches(
  public.submit_membership_application(current_setting('test.application')::uuid, 'draft-2026-12-25', 'ur'),
  '^RWS-A-[0-9]{4}-[0-9]{6}$', 'submitting issues an application reference in the RWS-A format');
select throws_ok(
  format($$select public.submit_membership_application(%L, 'draft-2026-12-25', 'en')$$,
    current_setting('test.application')),
  'P0001', 'This application has already been submitted', 'an application is submitted once');
select throws_ok(
  format($$select public.add_application_document(%L, 'other', 'image/png', 100, repeat('d', 64))$$,
    current_setting('test.application')),
  'P0001', 'Documents can be changed only while the application is a draft or more information was requested',
  'documents are frozen while the application is with the officer');

reset role;
select is((select status::text || ' ' || mobile_number from public.membership_applications
           where id = current_setting('test.application')::uuid),
  'submitted +919000000101', 'the submitted application records the verified mobile number');
select is((select array_agg(purpose::text || ':' || text_version || ':' || locale::text order by purpose)
           from public.consents where user_id = tests.user_id('applicant') and withdrawn_at is null),
  array['membership_terms:draft-2026-12-25:ur', 'data_processing:draft-2026-12-25:ur'],
  'both consents are recorded with the notice version and language');
select is((select count(*)::int from public.notification_outbox
           where recipient_id = tests.user_id('applicant') and template_key = 'membership.received'),
  1, 'the applicant is told the application was received');

select tests.authenticate_as('young');
select throws_ok(
  $$select public.save_membership_application('TEST Young',
    ((now() at time zone 'Asia/Kolkata')::date - interval '17 years')::date,
    'TEST street', 'Hyderabad', '500001', 'TEST student', null)$$,
  'P0001', 'Applicants must be 18 or older', 'applicants must be adults');

-- Who may act on an application -----------------------------------------------------------------

select tests.authenticate_as('loan_officer', 'aal2');
select throws_ok(format('select public.start_membership_review(%L)', current_setting('test.application')),
  '42501', 'Only a membership officer signed in with MFA can review applications',
  'a loan officer cannot review applications');
select tests.authenticate_as('officer', 'aal1');
select throws_ok(format('select public.start_membership_review(%L)', current_setting('test.application')),
  '42501', 'Only a membership officer signed in with MFA can review applications',
  'a membership officer without MFA cannot review applications');

select tests.authenticate_as('officer', 'aal2');
select lives_ok(format('select public.start_membership_review(%L)', current_setting('test.application')),
  'a membership officer starts the review');
select throws_ok(format('select public.approve_membership_application(%L)', current_setting('test.application')),
  'P0001', 'Verify an identity document before approving', 'approval needs a verified identity document');

select throws_ok(format('select public.request_membership_information(%L, %L)', current_setting('test.application'), 'x'),
  'P0001', 'Give a reason of 3 to 1000 characters', 'asking for information needs a reason');
select lives_ok(format('select public.review_member_document(%L, %L, null)', current_setting('test.identity_doc'), 'verified'),
  'the officer verifies the identity document');
select lives_ok(format('select public.request_membership_information(%L, %L)', current_setting('test.application'),
  'TEST please upload a clearer copy'), 'the officer asks for more information');

-- The applicant answers and resubmits; the reference stays. Changing the name sends the verified
-- identity document back for review: it vouched for the old name.
select tests.authenticate_as('applicant');
select public.save_membership_application('TEST Applicant Corrected', date '1990-01-01', 'TEST street', 'Karimnagar',
  '505001', 'TEST occupation', 'applicant@example.com');
select is((select status::text from public.member_documents where id = current_setting('test.identity_doc')::uuid),
  'pending', 'a change of name sends the verified identity document back for review');
select lives_ok(
  format($$select set_config('test.address_doc',
    public.add_application_document(%L, 'address_proof', 'image/jpeg', 4096, repeat('e', 64))::text, true)$$,
    current_setting('test.application')),
  'the applicant adds a document after information was requested');
select tests.store_document(current_setting('test.address_doc')::uuid);
select set_config('test.reference',
  (select reference from public.membership_applications where id = current_setting('test.application')::uuid), true);
select is(public.submit_membership_application(current_setting('test.application')::uuid, 'draft-2026-12-25', 'ur'),
  current_setting('test.reference'), 'resubmitting keeps the reference');

select tests.authenticate_as('officer', 'aal2');
select lives_ok(format('select public.review_member_document(%L, %L, null)', current_setting('test.identity_doc'), 'verified'),
  'the officer verifies the identity document again');
select throws_ok(format('select public.approve_membership_application(%L)', current_setting('test.application')),
  'P0001', 'Review every document before approving', 'approval waits until every document is reviewed');
select lives_ok(
  format($$select public.review_member_document(id, 'rejected', 'TEST unreadable') from public.member_documents
           where application_id = %L and kind = 'address_proof'$$, current_setting('test.application')),
  'the officer rejects the unreadable document');

select matches(public.approve_membership_application(current_setting('test.application')::uuid),
  '^RWS-M-[0-9]{6}$', 'approval issues a member ID in the RWS-M format');
select throws_ok(format('select public.reject_membership_application(%L, %L)', current_setting('test.application'), 'TEST late'),
  'P0001', 'This application has already been decided', 'a decided application cannot be decided again');
select tests.authenticate_as('applicant');
select throws_ok(
  $$select public.save_membership_application('TEST Again', date '1990-01-01', 'TEST street', 'Karimnagar',
    '505001', 'TEST occupation', null)$$,
  'P0001', 'You are already a member', 'a member cannot open a new application');

reset role;
select is((select ms.status::text || ' ' || (m.full_name = a.full_name)::text
           from public.membership_applications a
           join public.members m on m.id = a.member_id
           join public.memberships ms on ms.application_id = a.id
           where a.id = current_setting('test.application')::uuid),
  'active true', 'approval creates the member record and an active membership');
select is((select reviewed_by from public.membership_applications where id = current_setting('test.application')::uuid),
  tests.user_id('officer'), 'the application names the approving officer');
select is((select array_agg(event || ':' || to_status || ':' || (actor_id = tests.user_id('officer'))::text order by id)
           from public.membership_events where application_id = current_setting('test.application')::uuid),
  array['submitted:submitted:false', 'review_started:under_review:true', 'info_requested:info_required:true',
        'submitted:submitted:false', 'approved:approved:true'],
  'every status change leaves an event with its actor');
select is((select reason from public.membership_events
           where application_id = current_setting('test.application')::uuid and event = 'info_requested'),
  'TEST please upload a clearer copy', 'the event keeps the reason');
select is((select count(*)::int from public.audit_logs where table_name = 'public.membership_events'
           and new_values ->> 'application_id' = current_setting('test.application')),
  5, 'every event has an audit row');
select is((select array_agg(template_key order by template_key) from public.notification_outbox
           where recipient_id = tests.user_id('applicant')),
  array['membership.approved', 'membership.info_requested', 'membership.received', 'membership.received'],
  'the applicant is notified at each step');
select is((select count(*)::int from public.notification_outbox
           where recipient_id = tests.user_id('applicant') and params::text ilike '%clearer%'),
  0, 'notifications never carry the free-text reason');

-- Member IDs are gapless: the next approval takes the next number.
select tests.authenticate_as('second_applicant');
select set_config('test.second',
  public.save_membership_application('TEST Second', date '1985-05-05', 'TEST road', 'Hyderabad', '500001',
    'TEST occupation', null)::text, true);
select set_config('test.second_doc',
  public.add_application_document(current_setting('test.second')::uuid, 'identity_proof', 'image/png', 512,
    repeat('f', 64))::text, true);
select tests.store_document(current_setting('test.second_doc')::uuid);
select public.submit_membership_application(current_setting('test.second')::uuid, 'draft-2026-12-25', 'en');
select tests.authenticate_as('officer', 'aal2');
select public.review_member_document(current_setting('test.second_doc')::uuid, 'verified', null);
reset role;
select set_config('test.first_no', (select m.member_no from public.members m
  join public.membership_applications a on a.member_id = m.id where a.id = current_setting('test.application')::uuid), true);
select tests.authenticate_as('officer', 'aal2');
select is(public.approve_membership_application(current_setting('test.second')::uuid),
  'RWS-M-' || lpad((substr(current_setting('test.first_no'), 8)::int + 1)::text, 6, '0'),
  'member IDs are issued without gaps');

-- Separation of duties: an officer never acts on their own application --------------------------

select tests.authenticate_as('officer_applicant', 'aal2');
select set_config('test.own',
  public.save_membership_application('TEST Officer Applicant', date '1980-02-02', 'TEST lane', 'Warangal', '506001',
    'TEST occupation', null)::text, true);
select set_config('test.own_doc',
  public.add_application_document(current_setting('test.own')::uuid, 'identity_proof', 'application/pdf', 900,
    repeat('0', 64))::text, true);
select tests.store_document(current_setting('test.own_doc')::uuid);
select public.submit_membership_application(current_setting('test.own')::uuid, 'draft-2026-12-25', 'en');
select throws_ok(format('select public.start_membership_review(%L)', current_setting('test.own')),
  'P0001', 'You cannot act on your own application', 'an officer cannot review their own application');
select throws_ok(format('select public.review_member_document(%L, %L, null)', current_setting('test.own_doc'), 'verified'),
  'P0001', 'You cannot act on your own application', 'an officer cannot verify their own documents');
select throws_ok(format('select public.approve_membership_application(%L)', current_setting('test.own')),
  'P0001', 'You cannot act on your own application', 'an officer cannot approve their own application');

select tests.authenticate_as('officer', 'aal2');
select lives_ok(format('select public.reject_membership_application(%L, %L)', current_setting('test.own'),
  'TEST not eligible'), 'another officer can reject it, with a reason');
reset role;
select is((select status::text from public.membership_applications where id = current_setting('test.own')::uuid),
  'rejected', 'the rejected application is closed');
select is((select count(*)::int from public.notification_outbox
           where recipient_id = tests.user_id('officer_applicant') and template_key = 'membership.rejected'),
  1, 'the applicant is told about the rejection');

-- Suspension belongs to the membership ----------------------------------------------------------

select set_config('test.member', (select member_id::text from public.membership_applications
  where id = current_setting('test.application')::uuid), true);
select tests.authenticate_as('loan_officer', 'aal2');
select throws_ok(format('select public.set_membership_status(%L, %L, %L)', current_setting('test.member'),
  'suspended', 'TEST reason'),
  '42501', 'Only a membership officer or society admin signed in with MFA can suspend or reinstate members',
  'a loan officer cannot suspend a member');
select tests.authenticate_as('society_admin', 'aal2');
select lives_ok(format('select public.set_membership_status(%L, %L, %L)', current_setting('test.member'),
  'suspended', 'TEST missed meetings'), 'a society admin suspends a membership with a reason');
reset role;
select is((select status::text || ' ' || status_reason from public.memberships
           where member_id = current_setting('test.member')::uuid),
  'suspended TEST missed meetings', 'the membership is suspended');
select is((select event || ':' || from_status || '>' || to_status from public.membership_events
           where membership_id = (select id from public.memberships where member_id = current_setting('test.member')::uuid)),
  'suspended:active>suspended', 'the suspension leaves an event');

select * from finish();
rollback;
