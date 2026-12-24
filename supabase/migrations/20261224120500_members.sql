-- Phase 2.7 member records: tables, constraints and read policies. The registration and approval
-- workflows that write them arrive in phase 3, as database functions.
-- Collected fields follow spec section 2 and OPEN-QUESTIONS L6 and L7: no Aadhaar or other
-- identity numbers are stored, and applicants must be adults (checked at submission, phase 3).

-- An approved member. Created only when a membership officer approves an application.
create table public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete restrict,
  member_no text not null unique check (member_no ~ '^[A-Z]{2,6}/[0-9]{4}-[0-9]{2}/[0-9]{6}$'),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  date_of_birth date check (date_of_birth > date '1900-01-01'),
  address_line text check (address_line is null or char_length(address_line) <= 300),
  district text check (district is null or char_length(district) <= 80),
  pin_code text check (pin_code is null or pin_code ~ '^[1-9][0-9]{5}$'),
  occupation text check (occupation is null or char_length(occupation) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Target of composite foreign keys: a record that names a member also names the same person.
  unique (id, user_id)
);

create table public.membership_applications (
  id uuid primary key default gen_random_uuid(),
  -- Issued on submission by private.next_document_number(); drafts have none.
  reference text unique check (reference is null or reference ~ '^[A-Z]{2,6}/[0-9]{4}-[0-9]{2}/[0-9]{6}$'),
  applicant_id uuid not null references public.profiles (id) on delete restrict,
  status public.application_status not null default 'draft',
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  date_of_birth date check (date_of_birth > date '1900-01-01'),
  address_line text check (address_line is null or char_length(address_line) <= 300),
  district text check (district is null or char_length(district) <= 80),
  pin_code text check (pin_code is null or pin_code ~ '^[1-9][0-9]{5}$'),
  occupation text check (occupation is null or char_length(occupation) <= 120),
  submitted_at timestamptz,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  decision_reason text check (decision_reason is null or char_length(decision_reason) <= 1000),
  member_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The member record an approval created belongs to the applicant.
  foreign key (member_id, applicant_id) references public.members (id, user_id),
  unique (id, applicant_id),
  unique (id, member_id),
  -- A reference is issued on submission. Only drafts, and drafts withdrawn before submission, lack one.
  check ((reference is null) = (submitted_at is null)),
  check (status <> 'draft' or reference is null),
  check (reference is not null or status in ('draft', 'withdrawn')),
  check ((status = 'approved') = (member_id is not null)),
  check ((reviewed_by is null) = (reviewed_at is null)),
  check (status not in ('approved', 'rejected') or reviewed_by is not null),
  check (reviewed_by is null or reviewed_by <> applicant_id)
);
create unique index membership_applications_one_open on public.membership_applications (applicant_id)
  where status in ('draft', 'submitted', 'under_review', 'info_required');
create index membership_applications_applicant on public.membership_applications (applicant_id);
create index membership_applications_reviewed_by on public.membership_applications (reviewed_by);
create index membership_applications_member on public.membership_applications (member_id, applicant_id);
create index membership_applications_queue on public.membership_applications (status, submitted_at);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  application_id uuid,
  status public.membership_status not null default 'active',
  started_on date not null,
  ended_on date,
  approved_by uuid not null references public.profiles (id),
  status_reason text check (status_reason is null or char_length(status_reason) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_on is null or ended_on >= started_on),
  check ((status = 'exited') = (ended_on is not null)),
  -- The application behind a membership is the same member's.
  foreign key (application_id, member_id) references public.membership_applications (id, member_id)
);
create unique index memberships_one_current on public.memberships (member_id) where status <> 'exited';
create index memberships_member on public.memberships (member_id);
create index memberships_application on public.memberships (application_id, member_id);
create index memberships_approved_by on public.memberships (approved_by);

-- Files live in the private member-documents bucket at {owner_id}/{document_id}: the path holds
-- no names, numbers or file names. Documents are uploaded during the application, before a
-- member record exists, so the owner is the applicant's profile.
create table public.member_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  application_id uuid,
  kind public.document_kind not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  status public.document_status not null default 'pending',
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (storage_path = owner_id::text || '/' || id::text),
  check ((reviewed_by is null) = (reviewed_at is null)),
  check ((status = 'pending') = (reviewed_by is null)),
  check (reviewed_by is null or reviewed_by <> owner_id),
  -- A document attached to an application belongs to the applicant.
  foreign key (application_id, owner_id) references public.membership_applications (id, applicant_id)
);
create index member_documents_owner on public.member_documents (owner_id);
create index member_documents_application on public.member_documents (application_id, owner_id);
create index member_documents_reviewed_by on public.member_documents (reviewed_by);

-- Consent records: which text version a person agreed to, in which language, and when.
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  purpose public.consent_purpose not null,
  text_version text not null check (text_version ~ '^[a-z0-9._-]{1,40}$'),
  locale public.locale_code not null,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  check (withdrawn_at is null or withdrawn_at >= granted_at)
);
create unique index consents_one_active on public.consents (user_id, purpose) where withdrawn_at is null;
create index consents_user on public.consents (user_id);

-- A consent is history: it can only be withdrawn, once.
create function private.consents_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Consent records are never deleted; withdraw them instead' using errcode = 'P0001';
  end if;
  if old.withdrawn_at is not null
     or (new.id, new.user_id, new.purpose, new.text_version, new.locale, new.granted_at)
        is distinct from (old.id, old.user_id, old.purpose, old.text_version, old.locale, old.granted_at) then
    raise exception 'A consent record can only be withdrawn, once' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger consents_guard before update or delete on public.consents
  for each row execute function private.consents_guard();

-- Nobody approves their own membership, whichever path writes it.
create function private.memberships_not_self_approved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.members m where m.id = new.member_id and m.user_id = new.approved_by) then
    raise exception 'A member cannot approve their own membership' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger memberships_not_self_approved before insert or update of member_id, approved_by on public.memberships
  for each row execute function private.memberships_not_self_approved();

create trigger members_no_truncate before truncate on public.members
  for each statement execute function private.reject_change();
create trigger membership_applications_no_truncate before truncate on public.membership_applications
  for each statement execute function private.reject_change();
create trigger memberships_no_truncate before truncate on public.memberships
  for each statement execute function private.reject_change();
create trigger member_documents_no_truncate before truncate on public.member_documents
  for each statement execute function private.reject_change();
create trigger consents_no_truncate before truncate on public.consents
  for each statement execute function private.reject_change();

create trigger members_updated_at before update on public.members
  for each row execute function private.set_updated_at();
create trigger membership_applications_updated_at before update on public.membership_applications
  for each row execute function private.set_updated_at();
create trigger memberships_updated_at before update on public.memberships
  for each row execute function private.set_updated_at();
create trigger member_documents_updated_at before update on public.member_documents
  for each row execute function private.set_updated_at();

-- Audit allowlists hold ids, numbers, statuses and who acted when. Names, dates of birth,
-- addresses, PIN codes, occupations, document paths, hashes and free-text reasons stay out: the
-- audit log is permanent, and those can be corrected or erased in the source tables.
create trigger members_audit after insert or update or delete on public.members
  for each row execute function private.audit_row('id', 'user_id', 'member_no', 'district');
create trigger membership_applications_audit after insert or update or delete on public.membership_applications
  for each row execute function private.audit_row(
    'id', 'reference', 'applicant_id', 'status', 'district', 'submitted_at', 'reviewed_by', 'reviewed_at', 'member_id'
  );
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function private.audit_row(
    'id', 'member_id', 'application_id', 'status', 'started_on', 'ended_on', 'approved_by'
  );
create trigger member_documents_audit after insert or update or delete on public.member_documents
  for each row execute function private.audit_row(
    'id', 'owner_id', 'application_id', 'kind', 'mime_type', 'size_bytes', 'status', 'reviewed_by', 'reviewed_at'
  );
create trigger consents_audit after insert or update or delete on public.consents
  for each row execute function private.audit_row(
    'id', 'user_id', 'purpose', 'text_version', 'locale', 'granted_at', 'withdrawn_at'
  );

-- The caller's member id, or null if they are not an approved member.
create function private.current_member_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.members where user_id = auth.uid()
$$;

grant execute on function private.current_member_id() to authenticated;

alter table public.members enable row level security;
alter table public.membership_applications enable row level security;
alter table public.memberships enable row level security;
alter table public.member_documents enable row level security;
alter table public.consents enable row level security;

grant select on public.members, public.membership_applications, public.memberships,
  public.member_documents, public.consents to authenticated;

create policy members_read_own on public.members for select to authenticated
  using (user_id = (select auth.uid()));
create policy members_read_staff on public.members for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,membership_officer,auditor}')));

create policy membership_applications_read_own on public.membership_applications for select to authenticated
  using (applicant_id = (select auth.uid()));
create policy membership_applications_read_staff on public.membership_applications for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,membership_officer,auditor}')));

create policy memberships_read_own on public.memberships for select to authenticated
  using (member_id = (select private.current_member_id()));
create policy memberships_read_staff on public.memberships for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,membership_officer,auditor}')));

-- Loan, committee, finance and collection staff record loans and payments against members, so they
-- need to find them, but not their dates of birth, addresses or occupations. They get this list
-- instead of the tables. Anyone else gets no rows.
create function public.member_directory()
returns table (member_id uuid, member_no text, full_name text, membership_status public.membership_status)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.member_no, m.full_name, ms.status
  from public.members m
  left join public.memberships ms on ms.member_id = m.id and ms.status <> 'exited'
  where private.is_staff()
  order by m.member_no
$$;

grant execute on function public.member_directory() to authenticated;

create policy member_documents_read_own on public.member_documents for select to authenticated
  using (owner_id = (select auth.uid()));
create policy member_documents_read_staff on public.member_documents for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,membership_officer,auditor}')));

create policy consents_read_own on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy consents_read_staff on public.consents for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,membership_officer,auditor}')));
