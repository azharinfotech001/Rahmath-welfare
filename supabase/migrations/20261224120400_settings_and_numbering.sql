-- Phase 2.6 organization settings (ADR-0004) with a two-person change, and gapless document numbers.

create table public.organization_settings (
  id smallint primary key default 1 check (id = 1),
  financial_model public.financial_model not null default 'contributions_only',
  lending_enabled boolean not null default false,
  donations_enabled boolean not null default false,
  offline_cash_enabled boolean not null default false,
  foreign_donations_enabled boolean not null default false,
  last_change_request_id uuid,
  updated_at timestamptz not null default now()
);

comment on table public.organization_settings is
  'Single row. Changed only by approve_setting_change(): a super admin proposes, a different one approves.';

insert into public.organization_settings default values;

create table public.settings_change_requests (
  id uuid primary key default gen_random_uuid(),
  setting public.setting_name not null,
  new_value text not null,
  legal_reference text not null check (char_length(btrim(legal_reference)) between 5 and 500),
  status public.change_request_status not null default 'pending',
  requested_by uuid not null references public.profiles (id),
  requested_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  decision_reason text check (decision_reason is null or char_length(btrim(decision_reason)) between 3 and 500),
  check (
    case setting
      when 'financial_model' then new_value in ('contributions_only', 'authorized_savings')
      else new_value in ('true', 'false')
    end
  ),
  check ((status = 'pending') = (decided_by is null)),
  check ((decided_by is null) = (decided_at is null)),
  check ((decided_by is null) = (decision_reason is null)),
  check (status <> 'approved' or decided_by <> requested_by)
);
create unique index settings_change_requests_one_pending
  on public.settings_change_requests (setting) where status = 'pending';
create index settings_change_requests_requested_by on public.settings_change_requests (requested_by);
create index settings_change_requests_decided_by on public.settings_change_requests (decided_by);

alter table public.organization_settings
  add foreign key (last_change_request_id) references public.settings_change_requests (id);
create index organization_settings_last_change on public.organization_settings (last_change_request_id);

-- The settings row is never inserted or deleted after this migration, and its id never changes.
create function private.organization_settings_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'organization_settings has exactly one row; change it with approve_setting_change()'
    using errcode = 'P0001';
end
$$;

create trigger organization_settings_no_insert_delete
  before insert or delete on public.organization_settings
  for each row execute function private.organization_settings_guard();
create trigger organization_settings_no_truncate
  before truncate on public.organization_settings
  for each statement execute function private.reject_change();
create trigger organization_settings_updated_at before update on public.organization_settings
  for each row execute function private.set_updated_at();

-- A decided request is final.
create function private.settings_change_requests_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or old.status <> 'pending' then
    raise exception 'A decided settings change request cannot be changed or deleted' using errcode = 'P0001';
  end if;
  if (new.setting, new.new_value, new.legal_reference, new.requested_by, new.requested_at)
     is distinct from (old.setting, old.new_value, old.legal_reference, old.requested_by, old.requested_at) then
    raise exception 'Only the decision on a settings change request can be recorded' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger settings_change_requests_guard
  before update or delete on public.settings_change_requests
  for each row execute function private.settings_change_requests_guard();
create trigger settings_change_requests_no_truncate
  before truncate on public.settings_change_requests
  for each statement execute function private.reject_change();

create trigger organization_settings_audit after insert or update or delete on public.organization_settings
  for each row execute function private.audit_row(
    'id', 'financial_model', 'lending_enabled', 'donations_enabled', 'offline_cash_enabled',
    'foreign_donations_enabled', 'last_change_request_id'
  );
create trigger settings_change_requests_audit after insert or update or delete on public.settings_change_requests
  for each row execute function private.audit_row(
    'id', 'setting', 'new_value', 'legal_reference', 'status', 'requested_by', 'requested_at',
    'decided_by', 'decided_at', 'decision_reason'
  );

alter table public.organization_settings enable row level security;
alter table public.settings_change_requests enable row level security;

grant select on public.organization_settings, public.settings_change_requests to authenticated;

-- The flags are not secret: every signed-in person may see what is switched on.
create policy organization_settings_read on public.organization_settings for select to authenticated
  using (true);
create policy settings_change_requests_read on public.settings_change_requests for select to authenticated
  using ((select private.has_any_role('{super_admin,society_admin,auditor}')));

-- One place that answers "is this switched on?", for RPCs and policies alike.
create function private.financial_model()
returns public.financial_model
language sql
stable
security definer
set search_path = ''
as $$
  select financial_model from public.organization_settings where id = 1
$$;

create function private.feature_enabled(feature public.setting_name)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Fails closed: a missing name, or a setting that is not an on/off feature, counts as off.
  select coalesce((
    select case feature
      when 'lending_enabled' then s.lending_enabled
      when 'donations_enabled' then s.donations_enabled
      when 'offline_cash_enabled' then s.offline_cash_enabled
      when 'foreign_donations_enabled' then s.foreign_donations_enabled
    end
    from public.organization_settings s
    where s.id = 1
  ), false)
$$;

grant execute on function private.financial_model() to authenticated;
grant execute on function private.feature_enabled(public.setting_name) to authenticated;

create function private.current_setting_value(which public.setting_name)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case which
    when 'financial_model' then s.financial_model::text
    else private.feature_enabled(which)::text
  end
  from public.organization_settings s
  where s.id = 1
$$;

-- A super admin proposes a change and cites the legal opinion or committee resolution behind it.
create function public.request_setting_change(
  target public.setting_name,
  proposed_value text,
  legal_reference text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_id uuid;
begin
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can propose a settings change' using errcode = '42501';
  end if;
  if private.current_setting_value(target) = proposed_value then
    raise exception 'The setting already has that value' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.settings_change_requests where setting = target and status = 'pending') then
    raise exception 'A change to this setting is already waiting for approval' using errcode = 'P0001';
  end if;

  insert into public.settings_change_requests (setting, new_value, legal_reference, requested_by)
  values (target, proposed_value, btrim(legal_reference), auth.uid())
  returning id into request_id;
  return request_id;
end
$$;

-- A different super admin approves, and the change is applied in the same transaction.
create function public.approve_setting_change(request_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request public.settings_change_requests;
begin
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can approve a settings change' using errcode = '42501';
  end if;

  select * into request from public.settings_change_requests where id = request_id for update;
  if not found or request.status <> 'pending' then
    raise exception 'There is no pending settings change with that id' using errcode = 'P0001';
  end if;
  if request.requested_by = auth.uid() then
    raise exception 'A different super admin must approve this change' using errcode = '42501';
  end if;
  -- Both people must still be able to act: a removed super admin's proposal lapses.
  if not exists (
    select 1 from public.user_roles ur
    join public.staff_profiles sp on sp.user_id = ur.user_id
    where ur.user_id = request.requested_by and ur.role = 'super_admin' and ur.revoked_at is null and sp.is_active
  ) then
    raise exception 'The person who proposed this change is no longer an active super admin' using errcode = 'P0001';
  end if;

  update public.settings_change_requests
  set status = 'approved', decided_by = auth.uid(), decided_at = now(), decision_reason = btrim(reason)
  where id = request_id;

  update public.organization_settings
  set financial_model = case when request.setting = 'financial_model'
        then request.new_value::public.financial_model else financial_model end,
      lending_enabled = case when request.setting = 'lending_enabled'
        then request.new_value::boolean else lending_enabled end,
      donations_enabled = case when request.setting = 'donations_enabled'
        then request.new_value::boolean else donations_enabled end,
      offline_cash_enabled = case when request.setting = 'offline_cash_enabled'
        then request.new_value::boolean else offline_cash_enabled end,
      foreign_donations_enabled = case when request.setting = 'foreign_donations_enabled'
        then request.new_value::boolean else foreign_donations_enabled end,
      last_change_request_id = request_id
  where id = 1;
end
$$;

-- Any super admin may reject, the requester included (to withdraw a proposal).
create function public.reject_setting_change(request_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_role('super_admin') then
    raise exception 'Only a super admin signed in with MFA can reject a settings change' using errcode = '42501';
  end if;
  update public.settings_change_requests
  set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_reason = btrim(reason)
  where id = request_id and status = 'pending';
  if not found then
    raise exception 'There is no pending settings change with that id' using errcode = 'P0001';
  end if;
end
$$;

grant execute on function public.request_setting_change(public.setting_name, text, text) to authenticated;
grant execute on function public.approve_setting_change(uuid, text) to authenticated;
grant execute on function public.reject_setting_change(uuid, text) to authenticated;

-- Gapless numbers for receipts, applications and similar documents, per financial year
-- (April to March, India time). The counter row is locked and incremented inside the caller's
-- transaction, so a rolled-back transaction gives its number back and concurrent callers queue.
create table private.document_sequences (
  sequence_key text not null check (sequence_key ~ '^[a-z][a-z_]{1,39}$'),
  financial_year text not null check (financial_year ~ '^[0-9]{4}-[0-9]{2}$'),
  last_value bigint not null check (last_value > 0),
  primary key (sequence_key, financial_year)
);
alter table private.document_sequences enable row level security;

-- Each kind of document has exactly one prefix, and no two kinds share one, so two kinds can never
-- print the same number. A kind is bound to its prefix the first time it issues a number.
create table private.document_prefixes (
  sequence_key text primary key check (sequence_key ~ '^[a-z][a-z_]{1,39}$'),
  prefix text not null unique check (prefix ~ '^[A-Z]{2,6}$')
);
alter table private.document_prefixes enable row level security;

create function private.financial_year(on_date date)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when extract(month from on_date) >= 4
      then extract(year from on_date)::int || '-' || lpad(((extract(year from on_date)::int + 1) % 100)::text, 2, '0')
    else (extract(year from on_date)::int - 1) || '-' || lpad((extract(year from on_date)::int % 100)::text, 2, '0')
  end
$$;

create function private.next_document_number(
  sequence_key text,
  prefix text,
  on_date date default (now() at time zone 'Asia/Kolkata')::date
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_serial constant bigint := 999999;  -- six digits, as the number format requires
  year_label text := private.financial_year(on_date);
  bound_prefix text;
  issued bigint;
begin
  if prefix is null or prefix !~ '^[A-Z]{2,6}$' then
    raise exception 'Document prefix must be 2 to 6 capital letters' using errcode = 'P0001';
  end if;
  if on_date is null then
    raise exception 'A document number needs a date' using errcode = 'P0001';
  end if;

  insert into private.document_prefixes as p (sequence_key, prefix)
  values (next_document_number.sequence_key, next_document_number.prefix)
  on conflict do nothing;
  select p.prefix into bound_prefix from private.document_prefixes p
  where p.sequence_key = next_document_number.sequence_key;
  if bound_prefix is null then
    raise exception 'Prefix % already belongs to another kind of document', prefix using errcode = 'P0001';
  end if;
  if bound_prefix <> prefix then
    raise exception 'Documents of kind % use the prefix %', sequence_key, bound_prefix using errcode = 'P0001';
  end if;

  insert into private.document_sequences as s (sequence_key, financial_year, last_value)
  values (next_document_number.sequence_key, year_label, 1)
  on conflict on constraint document_sequences_pkey do update set last_value = s.last_value + 1
  returning s.last_value into issued;
  if issued > max_serial then
    raise exception 'No more % numbers are available for %', sequence_key, year_label using errcode = 'P0001';
  end if;
  return prefix || '/' || year_label || '/' || lpad(issued::text, 6, '0');
end
$$;
