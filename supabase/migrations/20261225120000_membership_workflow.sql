-- Phase 3 membership workflow (spec section 2; PLAN tasks 3.1, 3.3, 3.4, 3.5, 3.7; ADR-0009).
-- Applicants signed in with a mobile number save a draft, attach documents and submit. Membership
-- officers review, ask for more information, approve or reject. Status changes happen only here,
-- each one leaves a membership_events row with its actor (and reason where one is required), and
-- nobody acts on their own application.
-- Society answers of 2026-12-25: member IDs RWS-M-000001 (gapless, never reused); application
-- references RWS-A-2026-000001 (gapless per calendar year, India time); an identity document is
-- required (S15); adults in Telangana only (S15 default). Consent text is a draft (L7).

-- Number formats (S8) -----------------------------------------------------------------------------

alter table public.members drop constraint members_member_no_check;
alter table public.members add constraint members_member_no_check check (member_no ~ '^RWS-M-[0-9]{6}$');
alter table public.membership_applications drop constraint membership_applications_reference_check;
alter table public.membership_applications add constraint membership_applications_reference_check
  check (reference is null or reference ~ '^RWS-A-[0-9]{4}-[0-9]{6}$');

-- Counters for numbers that are not per financial year. The row is locked by the upsert, so
-- concurrent callers queue, and a rolled-back transaction gives its number back.
create table private.serial_counters (
  series text not null check (series in ('member', 'membership_application')),
  period text not null check (period = 'all' or period ~ '^[0-9]{4}$'),
  last_value integer not null check (last_value between 1 and 999999),
  primary key (series, period)
);
alter table private.serial_counters enable row level security;

create function private.next_serial(series text, period text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  issued integer;
begin
  insert into private.serial_counters as c (series, period, last_value)
  values (next_serial.series, next_serial.period, 1)
  on conflict on constraint serial_counters_pkey do update set last_value = c.last_value + 1
  returning c.last_value into issued;
  return issued;
exception
  when check_violation then
    raise exception 'No more % numbers are available for %', series, period using errcode = 'P0001';
end
$$;

create function private.next_member_number()
returns text
language sql
security definer
set search_path = ''
as $$
  select 'RWS-M-' || lpad(private.next_serial('member', 'all')::text, 6, '0')
$$;

create function private.next_application_reference()
returns text
language sql
security definer
set search_path = ''
as $$
  select 'RWS-A-' || y.label || '-' || lpad(private.next_serial('membership_application', y.label)::text, 6, '0')
  from (select extract(year from now() at time zone 'Asia/Kolkata')::int::text as label) y
$$;

-- Application details -----------------------------------------------------------------------------

-- A document counts only once the server has stored its checked file and confirmed it
-- (public.confirm_document_upload, service role only). Rows the API created without a file never
-- reach an officer.
alter table public.member_documents add column uploaded_at timestamptz;

alter table public.membership_applications
  add column mobile_number text check (mobile_number is null or mobile_number ~ '^\+91[6-9][0-9]{9}$'),
  add column email text check (
    email is null or (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
  ),
  add constraint membership_applications_submitted_mobile check (submitted_at is null or mobile_number is not null);

-- The 33 districts of Telangana. packages/shared/src/membership/districts.ts holds the same list
-- for the form; a unit test there keeps the two in step.
create function private.telangana_districts()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'Adilabad', 'Bhadradri Kothagudem', 'Hanumakonda', 'Hyderabad', 'Jagtial', 'Jangaon',
    'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy', 'Karimnagar', 'Khammam',
    'Kumuram Bheem Asifabad', 'Mahabubabad', 'Mahabubnagar', 'Mancherial', 'Medak', 'Medchal-Malkajgiri',
    'Mulugu', 'Nagarkurnool', 'Nalgonda', 'Narayanpet', 'Nirmal', 'Nizamabad', 'Peddapalli',
    'Rajanna Sircilla', 'Ranga Reddy', 'Sangareddy', 'Siddipet', 'Suryapet', 'Vikarabad', 'Wanaparthy',
    'Warangal', 'Yadadri Bhuvanagiri'
  ]
$$;

-- The version of the consent and declaration text the applicant must agree to. It changes only
-- with a migration, together with the text in packages/shared (CONSENT_NOTICE_VERSION). Draft
-- until the lawyer approves the wording (OPEN-QUESTIONS L7).
create function private.current_consent_version()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'draft-2026-12-25'
$$;

-- The caller's verified mobile number in E.164 form, or null. Only phone accounts can apply.
create function private.caller_mobile()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select '+' || regexp_replace(u.phone, '^\+', '')
  from auth.users u
  where u.id = auth.uid()
    and u.phone_confirmed_at is not null
    and regexp_replace(coalesce(u.phone, ''), '^\+', '') ~ '^91[6-9][0-9]{9}$'
$$;

-- Collapses every kind of whitespace (including no-break and other Unicode spaces) to one space.
create function private.tidy_text(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(value, '[\s\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]+', ' ', 'g'))
$$;

create function private.check_reason(reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if reason is null or char_length(btrim(reason)) not between 3 and 1000 then
    raise exception 'Give a reason of 3 to 1000 characters' using errcode = 'P0001';
  end if;
  return btrim(reason);
end
$$;

create function private.check_application_details(
  full_name text, date_of_birth date, address_line text, district text, pin_code text, occupation text, email text
)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if concat(full_name, address_line, occupation, email) ~ '[[:cntrl:]]' then
    raise exception 'Remove the special characters from your details' using errcode = 'P0001';
  end if;
  if full_name is null or char_length(btrim(full_name)) not between 2 and 120 then
    raise exception 'Enter your full name (2 to 120 characters)' using errcode = 'P0001';
  end if;
  if date_of_birth is null or date_of_birth <= date '1900-01-01' then
    raise exception 'Enter your date of birth' using errcode = 'P0001';
  end if;
  if date_of_birth > ((now() at time zone 'Asia/Kolkata')::date - interval '18 years')::date then
    raise exception 'Applicants must be 18 or older' using errcode = 'P0001';
  end if;
  if address_line is null or char_length(btrim(address_line)) not between 5 and 300 then
    raise exception 'Enter your address (5 to 300 characters)' using errcode = 'P0001';
  end if;
  if district is null or not (district = any (private.telangana_districts())) then
    raise exception 'Choose a district in Telangana' using errcode = 'P0001';
  end if;
  if pin_code is null or pin_code !~ '^50[0-9]{4}$' then
    raise exception 'Enter a Telangana PIN code (it starts with 50)' using errcode = 'P0001';
  end if;
  if occupation is null or char_length(btrim(occupation)) not between 2 and 120 then
    raise exception 'Enter your occupation (2 to 120 characters)' using errcode = 'P0001';
  end if;
  if email is not null and (char_length(email) > 254 or email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception 'Enter a valid email address, or leave it empty' using errcode = 'P0001';
  end if;
end
$$;

-- Status history --------------------------------------------------------------------------------
-- One row per status change, with who made it and why. Reasons are shown to the applicant or
-- member, so the review screens say so. The audit log copies everything except the reason text.

create table public.membership_events (
  id bigint generated always as identity primary key,
  application_id uuid references public.membership_applications (id),
  membership_id uuid references public.memberships (id),
  event text not null check (event in (
    'submitted', 'review_started', 'info_requested', 'approved', 'rejected', 'suspended', 'reinstated'
  )),
  from_status text not null,
  to_status text not null,
  actor_id uuid not null references public.profiles (id),
  reason text check (reason is null or char_length(btrim(reason)) between 3 and 1000),
  occurred_at timestamptz not null default now(),
  check (num_nonnulls(application_id, membership_id) = 1),
  check ((event in ('info_requested', 'rejected', 'suspended', 'reinstated')) = (reason is not null))
);
create index membership_events_application on public.membership_events (application_id, id);
create index membership_events_membership on public.membership_events (membership_id, id);
create index membership_events_actor on public.membership_events (actor_id);

create trigger membership_events_append_only before update or delete on public.membership_events
  for each row execute function private.reject_change();
create trigger membership_events_no_truncate before truncate on public.membership_events
  for each statement execute function private.reject_change();
create trigger membership_events_audit after insert or update or delete on public.membership_events
  for each row execute function private.audit_row(
    'id', 'application_id', 'membership_id', 'event', 'from_status', 'to_status', 'actor_id', 'occurred_at'
  );

alter table public.membership_events enable row level security;
grant select on public.membership_events to authenticated;

create policy membership_events_read_own on public.membership_events for select to authenticated
  using (
    exists (
      select 1 from public.membership_applications a
      where a.id = membership_events.application_id and a.applicant_id = (select auth.uid())
    )
    or exists (
      select 1 from public.memberships ms
      where ms.id = membership_events.membership_id and ms.member_id = (select private.current_member_id())
    )
  );
create policy membership_events_read_staff on public.membership_events for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,membership_officer,auditor}')));

-- Document access log ---------------------------------------------------------------------------
-- Staff open member documents only through log_document_access(); the storage policy below no
-- longer lets them read the bucket directly. No foreign keys: a log row outlives the document.

create table public.document_access_log (
  id bigint generated always as identity primary key,
  document_id uuid not null,
  owner_id uuid not null,
  accessed_by uuid not null,
  accessed_at timestamptz not null default now()
);
create index document_access_log_document on public.document_access_log (document_id, accessed_at desc);
create index document_access_log_accessed_by on public.document_access_log (accessed_by, accessed_at desc);

create trigger document_access_log_append_only before update or delete on public.document_access_log
  for each row execute function private.reject_change();
create trigger document_access_log_no_truncate before truncate on public.document_access_log
  for each statement execute function private.reject_change();
create trigger document_access_log_audit after insert or update or delete on public.document_access_log
  for each row execute function private.audit_row('id', 'document_id', 'owner_id', 'accessed_by', 'accessed_at');

alter table public.document_access_log enable row level security;
grant select on public.document_access_log to authenticated;
create policy document_access_log_read on public.document_access_log for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,auditor}')));

drop policy member_documents_objects_read on storage.objects;
create policy member_documents_objects_read_own on storage.objects for select to authenticated
  using (bucket_id = 'member-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Membership cards ------------------------------------------------------------------------------
-- The QR code carries only this random token; a scan looks the details up (S14).

create table private.member_cards (
  member_id uuid primary key references public.members (id),
  token text not null unique check (token ~ '^[0-9a-f]{32}$'),
  issued_at timestamptz not null default now()
);
alter table private.member_cards enable row level security;
-- The token is left out: the audit log is readable by super admins and auditors.
create trigger member_cards_audit after insert or update or delete on private.member_cards
  for each row execute function private.audit_row('member_id', 'issued_at');

-- Applicant functions ---------------------------------------------------------------------------

-- Serialises everything that decides whether a person has an open application or is a member:
-- saving, submitting and approval all take this lock first.
create function private.lock_applicant(applicant uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('membership_applicant:' || applicant::text, 0))
$$;

create function public.save_membership_application(
  full_name text, date_of_birth date, address_line text, district text, pin_code text, occupation text, email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  applicant uuid := auth.uid();
  clean_email text := nullif(lower(btrim(save_membership_application.email)), '');
  clean_name text := private.tidy_text(save_membership_application.full_name);
  clean_address text := private.tidy_text(save_membership_application.address_line);
  clean_occupation text := private.tidy_text(save_membership_application.occupation);
  open_id uuid;
  open_status public.application_status;
  old_name text;
  old_birth date;
begin
  perform private.lock_applicant(applicant);
  if private.caller_mobile() is null then
    raise exception 'Membership applications are made from an account signed in with a mobile number'
      using errcode = 'P0001';
  end if;
  if exists (select 1 from public.members m where m.user_id = applicant) then
    raise exception 'You are already a member' using errcode = 'P0001';
  end if;
  perform private.check_application_details(
    clean_name, date_of_birth, clean_address, district, pin_code, clean_occupation, clean_email
  );

  select a.id, a.status, a.full_name, a.date_of_birth into open_id, open_status, old_name, old_birth
  from public.membership_applications a
  where a.applicant_id = applicant and a.status in ('draft', 'submitted', 'under_review', 'info_required')
  for update;

  if open_id is null then
    insert into public.membership_applications (
      applicant_id, full_name, date_of_birth, address_line, district, pin_code, occupation, email
    )
    values (
      applicant, clean_name, save_membership_application.date_of_birth, clean_address,
      save_membership_application.district, save_membership_application.pin_code, clean_occupation, clean_email
    )
    returning id into open_id;
    return open_id;
  end if;

  if open_status not in ('draft', 'info_required') then
    raise exception 'This application is with a membership officer and cannot be changed now' using errcode = 'P0001';
  end if;
  update public.membership_applications a
  set full_name = clean_name,
      date_of_birth = save_membership_application.date_of_birth,
      address_line = clean_address,
      district = save_membership_application.district,
      pin_code = save_membership_application.pin_code,
      occupation = clean_occupation,
      email = clean_email
  where a.id = open_id;
  -- A verified identity document vouched for the old name and date of birth, not the new ones.
  if (clean_name, save_membership_application.date_of_birth) is distinct from (old_name, old_birth) then
    update public.member_documents d
    set status = 'pending', reviewed_by = null, reviewed_at = null, review_note = null
    where d.application_id = open_id and d.status <> 'pending';
  end if;
  return open_id;
end
$$;

-- The caller's application, locked, if they may still change its documents.
create function private.lock_own_open_application(application_id uuid)
returns public.membership_applications
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_row public.membership_applications;
begin
  select a.* into found_row from public.membership_applications a
  where a.id = lock_own_open_application.application_id and a.applicant_id = auth.uid()
  for update;
  if found_row.id is null then
    raise exception 'There is no open application of yours with that id' using errcode = 'P0001';
  end if;
  if found_row.status not in ('draft', 'info_required') then
    raise exception 'Documents can be changed only while the application is a draft or more information was requested'
      using errcode = 'P0001';
  end if;
  return found_row;
end
$$;

-- Creates the document row; the server then stores the checked file at the returned path
-- (ADR-0009). Returns the new document id.
create function public.add_application_document(
  application_id uuid, kind public.document_kind, mime_type text, size_bytes integer, sha256 text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_documents constant integer := 10;
  max_bytes constant integer := 5242880;
  application public.membership_applications := private.lock_own_open_application(application_id);
  new_document_id uuid := gen_random_uuid();
begin
  if mime_type is null or mime_type not in ('image/jpeg', 'image/png', 'application/pdf') then
    raise exception 'Only JPEG, PNG and PDF files can be uploaded' using errcode = 'P0001';
  end if;
  if size_bytes is null or size_bytes < 1 then
    raise exception 'The file is empty' using errcode = 'P0001';
  end if;
  if size_bytes > max_bytes then
    raise exception 'Files must be 5 MB or smaller' using errcode = 'P0001';
  end if;
  if sha256 is null or sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'The file fingerprint is not valid' using errcode = 'P0001';
  end if;
  if (select count(*) from public.member_documents d where d.application_id = application.id) >= max_documents then
    raise exception 'An application can have at most 10 documents' using errcode = 'P0001';
  end if;

  insert into public.member_documents (id, owner_id, application_id, kind, storage_path, mime_type, size_bytes, sha256)
  values (new_document_id, application.applicant_id, application.id, add_application_document.kind,
          application.applicant_id::text || '/' || new_document_id::text, add_application_document.mime_type,
          add_application_document.size_bytes, add_application_document.sha256);
  return new_document_id;
end
$$;

-- Removes a pending or rejected document from the caller's open application and returns its
-- storage path, so the server can delete the file. Verified documents stay as evidence.
create function public.remove_application_document(document_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed_path text;
  owning_application uuid;
begin
  select d.application_id into owning_application from public.member_documents d
  where d.id = remove_application_document.document_id and d.owner_id = auth.uid();
  if owning_application is null then
    raise exception 'There is no removable document of yours with that id' using errcode = 'P0001';
  end if;
  perform private.lock_own_open_application(owning_application);
  delete from public.member_documents d
  using public.membership_applications a
  where d.id = remove_application_document.document_id
    and d.owner_id = auth.uid()
    and a.id = d.application_id
    and a.status in ('draft', 'info_required')
    and d.status in ('pending', 'rejected')
  returning d.storage_path into removed_path;
  if removed_path is null then
    raise exception 'There is no removable document of yours with that id' using errcode = 'P0001';
  end if;
  return removed_path;
end
$$;

create function public.submit_membership_application(
  application_id uuid, consent_version text, consent_locale public.locale_code
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  applicant uuid := auth.uid();
  mobile text := private.caller_mobile();
  application public.membership_applications;
  issued_reference text;
  agreed_purpose public.consent_purpose;
begin
  perform private.lock_applicant(applicant);
  if exists (select 1 from public.members m where m.user_id = applicant) then
    raise exception 'You are already a member' using errcode = 'P0001';
  end if;
  select a.* into application from public.membership_applications a
  where a.id = submit_membership_application.application_id and a.applicant_id = applicant
  for update;
  if application.id is null then
    raise exception 'There is no application of yours with that id' using errcode = 'P0001';
  end if;
  if application.status in ('submitted', 'under_review') then
    raise exception 'This application has already been submitted' using errcode = 'P0001';
  end if;
  if application.status not in ('draft', 'info_required') then
    raise exception 'This application has already been decided' using errcode = 'P0001';
  end if;
  if mobile is null then
    raise exception 'Membership applications are made from an account signed in with a mobile number'
      using errcode = 'P0001';
  end if;
  perform private.check_application_details(
    application.full_name, application.date_of_birth, application.address_line, application.district,
    application.pin_code, application.occupation, application.email
  );
  if exists (select 1 from public.member_documents d where d.application_id = application.id and d.uploaded_at is null) then
    raise exception 'A document upload did not finish. Remove it and upload it again' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.member_documents d
    where d.application_id = application.id and d.kind = 'identity_proof' and d.status <> 'rejected'
  ) then
    raise exception 'Upload at least one identity document before you submit' using errcode = 'P0001';
  end if;
  if consent_version is distinct from private.current_consent_version() or consent_locale is null then
    raise exception 'The consent text has changed. Read it again and agree to the current version'
      using errcode = 'P0001';
  end if;

  -- Record both consents against the current text, replacing any given to an older version.
  foreach agreed_purpose in array array['membership_terms', 'data_processing']::public.consent_purpose[] loop
    if not exists (
      select 1 from public.consents c
      where c.user_id = applicant and c.purpose = agreed_purpose and c.withdrawn_at is null
        and c.text_version = consent_version
    ) then
      update public.consents c set withdrawn_at = now()
      where c.user_id = applicant and c.purpose = agreed_purpose and c.withdrawn_at is null;
      insert into public.consents (user_id, purpose, text_version, locale)
      values (applicant, agreed_purpose, consent_version, consent_locale);
    end if;
  end loop;

  issued_reference := coalesce(application.reference, private.next_application_reference());
  update public.membership_applications a
  set status = 'submitted',
      reference = issued_reference,
      submitted_at = coalesce(a.submitted_at, now()),
      mobile_number = mobile
  where a.id = application.id;

  insert into public.membership_events (application_id, event, from_status, to_status, actor_id)
  values (application.id, 'submitted', application.status::text, 'submitted', applicant);
  perform private.enqueue_notification(applicant, 'membership.received',
    jsonb_build_object('reference', issued_reference));
  return issued_reference;
end
$$;

-- Officer functions -----------------------------------------------------------------------------

create function private.require_membership_officer()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_role('membership_officer') then
    raise exception 'Only a membership officer signed in with MFA can review applications' using errcode = '42501';
  end if;
end
$$;

-- The application, locked, after checking that the caller may act on it.
create function private.lock_application_for_review(application_id uuid)
returns public.membership_applications
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_row public.membership_applications;
begin
  perform private.require_membership_officer();
  select a.* into found_row from public.membership_applications a
  where a.id = lock_application_for_review.application_id
  for update;
  if found_row.id is null then
    raise exception 'There is no application with that id' using errcode = 'P0001';
  end if;
  if found_row.applicant_id = auth.uid() then
    raise exception 'You cannot act on your own application' using errcode = 'P0001';
  end if;
  return found_row;
end
$$;

create function public.start_membership_review(application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  application public.membership_applications := private.lock_application_for_review(application_id);
begin
  if application.status <> 'submitted' then
    raise exception 'Only a submitted application can be taken into review' using errcode = 'P0001';
  end if;
  update public.membership_applications a set status = 'under_review' where a.id = application.id;
  insert into public.membership_events (application_id, event, from_status, to_status, actor_id)
  values (application.id, 'review_started', 'submitted', 'under_review', auth.uid());
end
$$;

create function public.request_membership_information(application_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  application public.membership_applications := private.lock_application_for_review(application_id);
  clean_reason text := private.check_reason(reason);
begin
  if application.status not in ('submitted', 'under_review') then
    raise exception 'Information can be requested only while the application is with a membership officer'
      using errcode = 'P0001';
  end if;
  update public.membership_applications a set status = 'info_required' where a.id = application.id;
  insert into public.membership_events (application_id, event, from_status, to_status, actor_id, reason)
  values (application.id, 'info_requested', application.status::text, 'info_required', auth.uid(), clean_reason);
  perform private.enqueue_notification(application.applicant_id, 'membership.info_requested',
    jsonb_build_object('reference', application.reference));
end
$$;

create function public.review_member_document(document_id uuid, decision public.document_status, note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  document public.member_documents;
  current_status public.application_status;
begin
  perform private.require_membership_officer();
  -- Lock the application before the document, in the same order as approval, so a review and an
  -- approval of the same application cannot both pass their checks.
  select a.status into current_status from public.membership_applications a
  where a.id = (select d.application_id from public.member_documents d where d.id = review_member_document.document_id)
  for update;
  select d.* into document from public.member_documents d where d.id = review_member_document.document_id for update;
  if document.id is null then
    raise exception 'There is no document with that id' using errcode = 'P0001';
  end if;
  if document.owner_id = auth.uid() then
    raise exception 'You cannot act on your own application' using errcode = 'P0001';
  end if;
  if decision is null or decision not in ('verified', 'rejected') then
    raise exception 'A document is either verified or rejected' using errcode = 'P0001';
  end if;
  if current_status is null or current_status not in ('submitted', 'under_review') then
    raise exception 'Documents can be reviewed only while the application is with a membership officer'
      using errcode = 'P0001';
  end if;
  update public.member_documents d
  set status = decision,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      -- The applicant reads the note, so only a rejection carries one.
      review_note = case when decision = 'rejected' then private.check_reason(note) end
  where d.id = document.id;
end
$$;

create function public.approve_membership_application(application_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  application public.membership_applications := private.lock_application_for_review(application_id);
  officer uuid := auth.uid();
  new_member_id uuid;
  new_member_no text;
begin
  perform private.lock_applicant(application.applicant_id);
  if application.status in ('approved', 'rejected', 'withdrawn') then
    raise exception 'This application has already been decided' using errcode = 'P0001';
  end if;
  if application.status not in ('submitted', 'under_review') then
    raise exception 'Only an application with a membership officer can be approved' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.member_documents d
    where d.application_id = application.id and d.kind = 'identity_proof' and d.status = 'verified'
  ) then
    raise exception 'Verify an identity document before approving' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.member_documents d where d.application_id = application.id and d.status = 'pending') then
    raise exception 'Review every document before approving' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.members m where m.user_id = application.applicant_id) then
    raise exception 'The applicant is already a member' using errcode = 'P0001';
  end if;

  new_member_no := private.next_member_number();
  insert into public.members (user_id, member_no, full_name, date_of_birth, address_line, district, pin_code, occupation)
  values (application.applicant_id, new_member_no, application.full_name, application.date_of_birth,
          application.address_line, application.district, application.pin_code, application.occupation)
  returning id into new_member_id;

  update public.membership_applications a
  set status = 'approved', reviewed_by = officer, reviewed_at = now(), member_id = new_member_id
  where a.id = application.id;

  insert into public.memberships (member_id, application_id, status, started_on, approved_by)
  values (new_member_id, application.id, 'active', (now() at time zone 'Asia/Kolkata')::date, officer);

  insert into private.member_cards (member_id, token)
  values (new_member_id, encode(extensions.gen_random_bytes(16), 'hex'));

  insert into public.membership_events (application_id, event, from_status, to_status, actor_id)
  values (application.id, 'approved', application.status::text, 'approved', officer);
  perform private.enqueue_notification(application.applicant_id, 'membership.approved',
    jsonb_build_object('member_no', new_member_no));
  return new_member_no;
end
$$;

create function public.reject_membership_application(application_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  application public.membership_applications := private.lock_application_for_review(application_id);
  clean_reason text := private.check_reason(reason);
begin
  if application.status in ('approved', 'rejected', 'withdrawn') then
    raise exception 'This application has already been decided' using errcode = 'P0001';
  end if;
  if application.status = 'draft' then
    raise exception 'Only a submitted application can be rejected' using errcode = 'P0001';
  end if;
  update public.membership_applications a
  set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), decision_reason = clean_reason
  where a.id = application.id;
  insert into public.membership_events (application_id, event, from_status, to_status, actor_id, reason)
  values (application.id, 'rejected', application.status::text, 'rejected', auth.uid(), clean_reason);
  perform private.enqueue_notification(application.applicant_id, 'membership.rejected',
    jsonb_build_object('reference', application.reference));
end
$$;

create function public.set_membership_status(member_id uuid, new_status public.membership_status, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  membership public.memberships;
  member_user uuid;
  clean_reason text;
begin
  if not private.has_any_role('{membership_officer,society_admin}') then
    raise exception 'Only a membership officer or society admin signed in with MFA can suspend or reinstate members'
      using errcode = '42501';
  end if;
  select ms.* into membership from public.memberships ms
  where ms.member_id = set_membership_status.member_id and ms.status <> 'exited'
  for update;
  if membership.id is null then
    raise exception 'There is no current membership for that member' using errcode = 'P0001';
  end if;
  select m.user_id into member_user from public.members m where m.id = membership.member_id;
  if member_user = auth.uid() then
    raise exception 'You cannot change your own membership' using errcode = 'P0001';
  end if;
  if new_status is null or new_status not in ('active', 'suspended') then
    raise exception 'A membership can only be suspended or reinstated here' using errcode = 'P0001';
  end if;
  clean_reason := private.check_reason(reason);
  if membership.status = new_status then
    raise exception 'The membership is already %', new_status using errcode = 'P0001';
  end if;

  update public.memberships ms set status = new_status, status_reason = clean_reason where ms.id = membership.id;
  insert into public.membership_events (membership_id, event, from_status, to_status, actor_id, reason)
  values (membership.id, case when new_status = 'suspended' then 'suspended' else 'reinstated' end,
          membership.status::text, new_status::text, auth.uid(), clean_reason);
  perform private.enqueue_notification(member_user,
    case when new_status = 'suspended' then 'membership.suspended' else 'membership.reinstated' end);
end
$$;

-- Records that the caller opened a member document and returns its storage path, which the
-- admin server then reads with the service role (ADR-0009).
create function public.log_document_access(document_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  document public.member_documents;
begin
  if not private.has_any_role('{super_admin,society_admin,membership_officer,auditor}') then
    raise exception 'Only membership staff signed in with MFA can open member documents' using errcode = '42501';
  end if;
  select d.* into document from public.member_documents d where d.id = log_document_access.document_id;
  if document.id is null then
    raise exception 'There is no document with that id' using errcode = 'P0001';
  end if;
  insert into public.document_access_log (document_id, owner_id, accessed_by)
  values (document.id, document.owner_id, auth.uid());
  return document.storage_path;
end
$$;

-- Card and verification -------------------------------------------------------------------------

create function public.my_membership_card()
returns table (
  member_no text, full_name text, membership_status public.membership_status, started_on date, card_token text
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.member_no, m.full_name, ms.status, ms.started_on, c.token
  from public.members m
  join private.member_cards c on c.member_id = m.id
  left join public.memberships ms on ms.member_id = m.id and ms.status <> 'exited'
  where m.user_id = auth.uid()
$$;

-- Fixed-window counter, per bucket. Old windows are swept when a new one opens.
create table private.rate_limit_windows (
  bucket text not null check (char_length(bucket) between 1 and 200),
  window_start timestamptz not null,
  hits integer not null check (hits > 0),
  primary key (bucket, window_start)
);
create index rate_limit_windows_start on private.rate_limit_windows (window_start);
alter table private.rate_limit_windows enable row level security;

create function private.consume_rate_limit(bucket text, max_hits integer, window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  started timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  used integer;
begin
  insert into private.rate_limit_windows as w (bucket, window_start, hits)
  values (consume_rate_limit.bucket, started, 1)
  on conflict on constraint rate_limit_windows_pkey do update set hits = w.hits + 1
  returning w.hits into used;
  if used = 1 then
    delete from private.rate_limit_windows w where w.window_start < started - interval '1 day';
  end if;
  return used <= max_hits;
end
$$;

-- What a scan of the membership-card QR code may reveal (S14): the member ID, the first name and
-- whether the membership is active. Only the web server calls it, with the service role (in public
-- so the Data API can reach it; executable by service_role alone, test 042); the
-- client key is a hash of the client's address, never the address itself.
create function public.verify_member_card(card_token text, client_key text)
returns table (outcome text, member_no text, first_name text, is_active boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  scans_per_window constant integer := 30;
  window_seconds constant integer := 600;
begin
  if not private.consume_rate_limit('verify:' || left(coalesce(client_key, ''), 128), scans_per_window, window_seconds) then
    return query select 'rate_limited'::text, null::text, null::text, null::boolean;
    return;
  end if;
  if card_token is not null and card_token ~ '^[0-9a-f]{32}$' then
    return query
      select 'found'::text, m.member_no, (regexp_split_to_array(private.tidy_text(m.full_name), ' '))[1],
             coalesce(ms.status = 'active', false)
      from private.member_cards c
      join public.members m on m.id = c.member_id
      left join public.memberships ms on ms.member_id = m.id and ms.status <> 'exited'
      where c.token = card_token;
    if found then
      return;
    end if;
  end if;
  return query select 'not_found'::text, null::text, null::text, null::boolean;
end
$$;

-- Called by the web server, with the service role, after it has checked a file's content and
-- stored it at the document's path (ADR-0009). Fails if the file is not in the bucket.
create function public.confirm_document_upload(document_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.member_documents d
  set uploaded_at = now()
  where d.id = confirm_document_upload.document_id
    and d.uploaded_at is null
    and exists (select 1 from storage.objects o where o.bucket_id = 'member-documents' and o.name = d.storage_path);
  if not found then
    raise exception 'There is no stored, unconfirmed file for that document' using errcode = 'P0001';
  end if;
end
$$;

-- Grants ----------------------------------------------------------------------------------------

grant execute on function public.save_membership_application(text, date, text, text, text, text, text) to authenticated;
grant execute on function public.add_application_document(uuid, public.document_kind, text, integer, text) to authenticated;
grant execute on function public.remove_application_document(uuid) to authenticated;
grant execute on function public.submit_membership_application(uuid, text, public.locale_code) to authenticated;
grant execute on function public.start_membership_review(uuid) to authenticated;
grant execute on function public.request_membership_information(uuid, text) to authenticated;
grant execute on function public.review_member_document(uuid, public.document_status, text) to authenticated;
grant execute on function public.approve_membership_application(uuid) to authenticated;
grant execute on function public.reject_membership_application(uuid, text) to authenticated;
grant execute on function public.set_membership_status(uuid, public.membership_status, text) to authenticated;
grant execute on function public.log_document_access(uuid) to authenticated;
grant execute on function public.my_membership_card() to authenticated;
grant execute on function public.verify_member_card(text, text) to service_role;
grant execute on function public.confirm_document_upload(uuid) to service_role;
