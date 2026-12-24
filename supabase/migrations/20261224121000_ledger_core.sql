-- Phase 2.8 ledger core (ADR-0003): an append-only, double-entry ledger in integer paise.
--
-- - Only private.post_entry() and private.reverse_entry() write it, and no API role can call them.
--   Domain functions in later phases (record a contribution, disburse a loan, apply a payment)
--   call them; there is no generic "post a journal" endpoint.
-- - Every entry balances (debits equal credits, at least two lines), checked when its transaction
--   ends, and is sealed: lines can only be added in the transaction that created the entry.
-- - Nothing posted is ever updated or deleted, even by the table owner. Corrections are
--   reversals (the same lines with sides flipped) followed by a new entry.
-- - Balances are always derived from journal lines; nothing stores a balance.
--
-- The chart of accounts below is ADR-0003's provisional chart, marked provisional until the
-- society's accountant approves it (OPEN-QUESTIONS A1). Balances are internal records, never
-- described as money held by a bank.

create type ledger.account_type as enum ('asset', 'liability', 'equity', 'income', 'expense');
create type ledger.entry_side as enum ('debit', 'credit');
create type ledger.entry_kind as enum (
  'opening_balance', 'contribution', 'loan_disbursement', 'loan_repayment', 'loan_waiver',
  'donation', 'welfare_distribution', 'expense', 'gateway_settlement', 'cash_deposit', 'reversal'
);

-- Accounts ------------------------------------------------------------------------------------

-- Control accounts plus dimensions: one account for all member contributions, with the member on
-- each line, rather than one account per member. needs_* says which dimensions every line on the
-- account must carry; lines on other accounts must leave them empty.
create table ledger.ledger_accounts (
  code text primary key check (code ~ '^[0-9]{4}$'),
  name text not null check (char_length(btrim(name)) between 3 and 120),
  account_type ledger.account_type not null,
  needs_member boolean not null default false,
  needs_loan boolean not null default false,
  needs_program boolean not null default false,
  needs_collector boolean not null default false,
  posting_allowed boolean not null default true,
  is_provisional boolean not null default true,
  created_at timestamptz not null default now()
);

insert into ledger.ledger_accounts
  (code, name, account_type, needs_member, needs_loan, needs_program, needs_collector, posting_allowed) values
  ('1000', 'Cash in hand', 'asset', false, false, false, true, true),
  ('1010', 'Bank account (one account per real bank account, to be named)', 'asset', false, false, false, false, true),
  ('1020', 'Payment gateway clearing', 'asset', false, false, false, false, true),
  ('1100', 'Loan principal receivable', 'asset', true, true, false, false, false),
  ('2000', 'Member contributions (treatment pending legal and CA advice)', 'liability', true, false, false, false, true),
  ('2100', 'Authorized savings (inactive until legally verified)', 'liability', true, false, false, false, false),
  ('2200', 'Unapplied receipts', 'liability', true, false, false, false, true),
  ('3000', 'Society fund and opening balances', 'equity', false, false, false, false, true),
  ('4000', 'Donations, unrestricted', 'income', false, false, false, false, true),
  ('4010', 'Donations, restricted', 'income', false, false, true, false, false),
  ('5000', 'Welfare distributions', 'expense', false, false, true, false, false),
  ('5100', 'Administrative expenses', 'expense', false, false, false, false, true),
  ('5200', 'Payment gateway charges', 'expense', false, false, false, false, true),
  ('5300', 'Loan waivers and write-offs', 'expense', true, true, false, false, false);

-- 1100, 5300 (loans, phase 6) and 4010, 5000 (welfare programs, phase 10) stay closed to postings
-- until the migration that creates their table adds the foreign key on journal_lines.loan_id or
-- program_id; that migration also opens them. Until then nothing can point at a made-up loan or
-- program, and the append-only ledger never holds a line the later foreign key would reject.

-- An account's code, type and dimensions never change once created: a different meaning is a new
-- account. Name, posting_allowed and is_provisional may change (by migration only).
create function private.ledger_accounts_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Ledger accounts are never deleted; stop posting to them instead' using errcode = 'P0001';
  end if;
  if (new.code, new.account_type, new.needs_member, new.needs_loan, new.needs_program, new.needs_collector)
     is distinct from (old.code, old.account_type, old.needs_member, old.needs_loan, old.needs_program, old.needs_collector) then
    raise exception 'A ledger account''s code, type and dimensions cannot change; create a new account' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger ledger_accounts_guard before update or delete on ledger.ledger_accounts
  for each row execute function private.ledger_accounts_guard();
create trigger ledger_accounts_no_truncate before truncate on ledger.ledger_accounts
  for each statement execute function private.reject_change();
create trigger ledger_accounts_audit after insert or update or delete on ledger.ledger_accounts
  for each row execute function private.audit_row(
    'code', 'name', 'account_type', 'needs_member', 'needs_loan', 'needs_program', 'needs_collector',
    'posting_allowed', 'is_provisional'
  );

-- Accounting periods --------------------------------------------------------------------------

-- One row per April-March financial year, created open on the first posting. A closed period
-- accepts no postings and is never reopened. Who may close a period is OPEN-QUESTIONS A4.
create table ledger.accounting_periods (
  financial_year text primary key check (financial_year ~ '^[0-9]{4}-[0-9]{2}$'),
  starts_on date not null,
  ends_on date not null,
  closed_at timestamptz,
  closed_by uuid references public.profiles (id),
  check (starts_on = make_date(left(financial_year, 4)::int, 4, 1)),
  check (ends_on = make_date(left(financial_year, 4)::int + 1, 3, 31)),
  check (closed_by is null or closed_at is not null)
);
create index accounting_periods_closed_by on ledger.accounting_periods (closed_by);

create function private.accounting_periods_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Accounting periods are never deleted' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and (
       old.closed_at is not null
       or (new.financial_year, new.starts_on, new.ends_on) is distinct from (old.financial_year, old.starts_on, old.ends_on)) then
    raise exception 'A closed accounting period cannot be reopened or changed' using errcode = 'P0001';
  end if;
  -- Closing: only a year that has ended, and only after every earlier year is closed, so a
  -- closed year's balances can never change through a posting into an earlier one.
  if new.closed_at is not null then
    perform pg_advisory_xact_lock(hashtext('ledger.period_close'));
    if new.ends_on >= (now() at time zone 'Asia/Kolkata')::date then
      raise exception 'An accounting period can only be closed after it ends' using errcode = 'P0001';
    end if;
    if exists (select 1 from ledger.accounting_periods p where p.ends_on < new.starts_on and p.closed_at is null) then
      raise exception 'Close the earlier accounting periods first' using errcode = 'P0001';
    end if;
  end if;
  return new;
end
$$;

create trigger accounting_periods_guard before insert or update or delete on ledger.accounting_periods
  for each row execute function private.accounting_periods_guard();
create trigger accounting_periods_no_truncate before truncate on ledger.accounting_periods
  for each statement execute function private.reject_change();
create trigger accounting_periods_audit after insert or update or delete on ledger.accounting_periods
  for each row execute function private.audit_row('financial_year', 'starts_on', 'ends_on', 'closed_at', 'closed_by');

-- Journal ---------------------------------------------------------------------------------------

create table ledger.journal_entries (
  id uuid primary key default gen_random_uuid(),
  entry_no text not null unique check (entry_no ~ '^JV/[0-9]{4}-[0-9]{2}/[0-9]{6}$'),
  kind ledger.entry_kind not null,
  txn_date date not null check (txn_date >= date '2000-01-01'),
  -- Written by the domain function that posts; never personal details.
  narration text not null check (char_length(btrim(narration)) between 3 and 300),
  -- The caller's retry key: repeating a posting with the same key returns the original entry.
  idempotency_key text not null unique check (idempotency_key ~ '^[A-Za-z0-9:._-]{8,120}$'),
  -- The business record behind the entry (a receipt, a disbursement). A record has at most one
  -- standing entry: a replacement is posted only after the previous one is reversed, and takes
  -- the next revision number (set by private.write_entry()).
  source_type text check (source_type is null or source_type ~ '^[a-z][a-z_]{1,39}$'),
  source_id uuid,
  source_revision smallint check (source_revision between 1 and 999),
  -- Unique: an entry is reversed at most once.
  reverses_entry_id uuid unique references ledger.journal_entries (id),
  created_by uuid references public.profiles (id),
  approved_by uuid references public.profiles (id),
  posted_at timestamptz not null default now(),
  -- The transaction that created the entry; lines may be added only inside it (sealing).
  created_xid xid8 not null default pg_current_xact_id(),
  unique (source_type, source_id, source_revision),
  check ((source_type is null) = (source_id is null)),
  check ((source_type is null) = (source_revision is null)),
  check ((kind = 'reversal') = (reverses_entry_id is not null)),
  -- A second approver is a different, known person.
  check (approved_by is null or created_by is not null),
  check (approved_by is null or approved_by is distinct from created_by)
);
create index journal_entries_txn_date on ledger.journal_entries (txn_date);
create index journal_entries_created_by on ledger.journal_entries (created_by);
create index journal_entries_approved_by on ledger.journal_entries (approved_by);

-- Amounts are integer paise (ADR-0002). The upper bound, 10^14 paise (one lakh crore rupees),
-- only stops absurd values; sums use numeric, so they cannot overflow.
create table ledger.journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references ledger.journal_entries (id),
  line_no smallint not null check (line_no between 1 and 500),
  account_code text not null references ledger.ledger_accounts (code),
  side ledger.entry_side not null,
  amount_paise bigint not null check (amount_paise > 0 and amount_paise <= 100000000000000),
  member_id uuid references public.members (id),
  -- Loans (phase 6) and welfare programs (phase 10) get their tables, and these columns their
  -- foreign keys, in those phases; until then every account that needs them refuses postings.
  -- Phase 6 should use (loan_id, member_id) -> loans (id, member_id), so a line cannot pair one
  -- member with another member's loan.
  loan_id uuid,
  program_id uuid,
  collector_id uuid references public.profiles (id),
  unique (entry_id, line_no)
);
create index journal_lines_account on ledger.journal_lines (account_code, member_id);
create index journal_lines_member on ledger.journal_lines (member_id);
create index journal_lines_collector on ledger.journal_lines (collector_id);

-- Every entry, however it is written: the creating transaction and posting time come from the
-- database, the date is not in the future, the number belongs to the date's financial year, and
-- neither that year nor any later one is closed. Periods from the entry's date onwards are locked
-- for share, so closing a period waits for postings that would change its balances.
create function private.journal_entries_stamp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  year_label text := private.financial_year(new.txn_date);
  closed_year text;
begin
  new.created_xid := pg_current_xact_id();
  new.posted_at := now();

  if new.txn_date > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'A posting cannot be dated in the future' using errcode = 'P0001';
  end if;
  if split_part(new.entry_no, '/', 2) <> year_label then
    raise exception 'Entry number % does not belong to the % financial year', new.entry_no, year_label using errcode = 'P0001';
  end if;

  insert into ledger.accounting_periods (financial_year, starts_on, ends_on)
  values (year_label, make_date(left(year_label, 4)::int, 4, 1), make_date(left(year_label, 4)::int + 1, 3, 31))
  on conflict do nothing;
  perform 1 from ledger.accounting_periods p where p.ends_on >= new.txn_date for share;
  select p.financial_year into closed_year from ledger.accounting_periods p
  where p.ends_on >= new.txn_date and p.closed_at is not null
  order by p.ends_on limit 1;
  if closed_year is not null then
    raise exception 'The % accounting period is closed', closed_year using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger journal_entries_stamp before insert on ledger.journal_entries
  for each row execute function private.journal_entries_stamp();

-- Each line: its entry is still open (same transaction), its account exists and accepts
-- postings, and it carries exactly the dimensions the account needs.
create function private.journal_lines_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  account ledger.ledger_accounts;
  owning_kind ledger.entry_kind;
begin
  -- posted_at as well as the xid: after a logical restore into a new cluster, old xids recur.
  select e.kind into owning_kind from ledger.journal_entries e
  where e.id = new.entry_id and e.created_xid = pg_current_xact_id() and e.posted_at = now();
  if not found then
    raise exception 'Lines can only be added in the transaction that created their journal entry' using errcode = 'P0001';
  end if;

  select * into account from ledger.ledger_accounts where code = new.account_code;
  if not found then
    raise exception 'There is no ledger account %', new.account_code using errcode = 'P0001';
  end if;
  -- A reversal undoes lines that were valid when posted, so it is never blocked by an account
  -- retired, or a collector who left, since then.
  if not account.posting_allowed and owning_kind <> 'reversal' then
    raise exception 'Account % does not accept postings', account.code using errcode = 'P0001';
  end if;

  if account.needs_member and new.member_id is null then
    raise exception 'Account % needs a member on every line', account.code using errcode = 'P0001';
  elsif not account.needs_member and new.member_id is not null then
    raise exception 'Account % does not take a member', account.code using errcode = 'P0001';
  end if;
  if account.needs_loan and new.loan_id is null then
    raise exception 'Account % needs a loan on every line', account.code using errcode = 'P0001';
  elsif not account.needs_loan and new.loan_id is not null then
    raise exception 'Account % does not take a loan', account.code using errcode = 'P0001';
  end if;
  if account.needs_program and new.program_id is null then
    raise exception 'Account % needs a welfare program on every line', account.code using errcode = 'P0001';
  elsif not account.needs_program and new.program_id is not null then
    raise exception 'Account % does not take a welfare program', account.code using errcode = 'P0001';
  end if;
  if account.needs_collector and new.collector_id is null then
    raise exception 'Account % needs the collecting staff member on every line', account.code using errcode = 'P0001';
  elsif not account.needs_collector and new.collector_id is not null then
    raise exception 'Account % does not take a collector', account.code using errcode = 'P0001';
  end if;
  if new.collector_id is not null and owning_kind <> 'reversal'
     and not exists (select 1 from public.staff_profiles s where s.user_id = new.collector_id and s.is_active) then
    raise exception 'Cash can only be held by an active staff member' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger journal_lines_check before insert on ledger.journal_lines
  for each row execute function private.journal_lines_check();

-- Checked when the transaction ends (or at SET CONSTRAINTS ... IMMEDIATE), for every entry that
-- gained an entry row or a line in it.
create function private.assert_entry_balanced()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
  line_count integer;
  debits numeric;
  credits numeric;
begin
  if tg_table_name = 'journal_entries' then
    target := new.id;
  else
    target := new.entry_id;
  end if;

  select count(*),
         coalesce(sum(amount_paise) filter (where side = 'debit'), 0),
         coalesce(sum(amount_paise) filter (where side = 'credit'), 0)
  into line_count, debits, credits
  from ledger.journal_lines where entry_id = target;

  if line_count < 2 then
    raise exception 'A journal entry needs at least two lines' using errcode = 'P0001';
  end if;
  if debits <> credits then
    raise exception 'Journal entry does not balance: debits % paise, credits % paise', debits, credits
      using errcode = 'P0001';
  end if;
  return null;
end
$$;

create constraint trigger journal_entries_balanced after insert on ledger.journal_entries
  deferrable initially deferred for each row execute function private.assert_entry_balanced();
create constraint trigger journal_lines_balanced after insert on ledger.journal_lines
  deferrable initially deferred for each row execute function private.assert_entry_balanced();

-- Append-only, for everyone including the owner.
create trigger journal_entries_append_only before update or delete on ledger.journal_entries
  for each row execute function private.reject_change();
create trigger journal_entries_no_truncate before truncate on ledger.journal_entries
  for each statement execute function private.reject_change();
create trigger journal_lines_append_only before update or delete on ledger.journal_lines
  for each row execute function private.reject_change();
create trigger journal_lines_no_truncate before truncate on ledger.journal_lines
  for each statement execute function private.reject_change();

-- No API role touches the ledger: no schema usage, no table privileges, RLS on with no policies.
alter table ledger.ledger_accounts enable row level security;
alter table ledger.accounting_periods enable row level security;
alter table ledger.journal_entries enable row level security;
alter table ledger.journal_lines enable row level security;
revoke all on all tables in schema ledger from anon, authenticated, service_role;
alter default privileges for role postgres in schema ledger
  revoke all on tables from anon, authenticated, service_role;

-- Posting ---------------------------------------------------------------------------------------

-- The lines in a fixed, comparable form: used to validate input and to recognise a repeated
-- posting. Accepts amounts as JSON strings or numbers, but only whole positive paise.
create function private.canonical_lines(entry_lines jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  max_lines constant integer := 500;
  allowed_keys constant text[] := array['account', 'side', 'amount_paise', 'member_id', 'loan_id', 'program_id', 'collector_id'];
  line jsonb;
  result jsonb := '[]'::jsonb;
begin
  if entry_lines is null or jsonb_typeof(entry_lines) <> 'array' or jsonb_array_length(entry_lines) < 2 then
    raise exception 'A journal entry needs at least two lines' using errcode = 'P0001';
  end if;
  if jsonb_array_length(entry_lines) > max_lines then
    raise exception 'A journal entry can have at most % lines', max_lines using errcode = 'P0001';
  end if;

  for line in select value from jsonb_array_elements(entry_lines) loop
    if jsonb_typeof(line) <> 'object' or exists (select 1 from jsonb_object_keys(line) k where k <> all (allowed_keys)) then
      raise exception 'Each line is an object with only these fields: %', array_to_string(allowed_keys, ', ')
        using errcode = 'P0001';
    end if;
    if coalesce(line ->> 'side', '') not in ('debit', 'credit') then
      raise exception 'Each line is either a debit or a credit' using errcode = 'P0001';
    end if;
    if coalesce(line ->> 'amount_paise', '') !~ '^[1-9][0-9]{0,13}$' then
      raise exception 'Amounts are whole paise greater than zero' using errcode = 'P0001';
    end if;
    if coalesce(line ->> 'account', '') !~ '^[0-9]{4}$'
       or not exists (select 1 from ledger.ledger_accounts a where a.code = line ->> 'account') then
      raise exception 'There is no ledger account %', coalesce(line ->> 'account', '(none)') using errcode = 'P0001';
    end if;
    begin
      result := result || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
        'account', line ->> 'account',
        'side', line ->> 'side',
        'amount_paise', line ->> 'amount_paise',
        'member_id', (line ->> 'member_id')::uuid,
        'loan_id', (line ->> 'loan_id')::uuid,
        'program_id', (line ->> 'program_id')::uuid,
        'collector_id', (line ->> 'collector_id')::uuid
      )));
    exception
      when invalid_text_representation then
        raise exception 'Line dimensions must be ids' using errcode = 'P0001';
    end;
  end loop;
  return result;
end
$$;

-- An existing entry's lines in the same form as private.canonical_lines().
create function private.stored_lines(target uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'account', l.account_code, 'side', l.side::text, 'amount_paise', l.amount_paise::text,
           'member_id', l.member_id, 'loan_id', l.loan_id, 'program_id', l.program_id,
           'collector_id', l.collector_id
         )) order by l.line_no), '[]'::jsonb)
  from ledger.journal_lines l where l.entry_id = target
$$;

-- Lines in a fixed order, so a retry that lists the same lines differently is still recognised.
create function private.sorted_lines(entry_lines jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(l order by l::text), '[]'::jsonb) from jsonb_array_elements(entry_lines) as l
$$;

-- The one place that writes an entry. Callers: private.post_entry() and private.reverse_entry().
-- entry_date must come from the business record (the receipt date, the disbursement date), never
-- from "today", or a retry after midnight would no longer match the first attempt.
create function private.write_entry(
  entry_kind ledger.entry_kind,
  entry_date date,
  entry_narration text,
  idempotency_key text,
  source_type text,
  source_id uuid,
  entry_lines jsonb,
  reverses_entry_id uuid,
  created_by uuid,
  approved_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  lines jsonb := private.canonical_lines(entry_lines);
  existing ledger.journal_entries;
  revision smallint;
  new_entry uuid;
begin
  -- Postings that share a key run one after another, so a retry always finds the first one; so
  -- do postings for one business record. Always key first, then record, so these cannot deadlock.
  perform pg_advisory_xact_lock(hashtext('ledger.idempotency:' || coalesce(idempotency_key, '')));
  if source_type is not null then
    perform pg_advisory_xact_lock(hashtext('ledger.source:' || source_type || ':' || coalesce(source_id::text, '')));
  end if;

  select * into existing from ledger.journal_entries e where e.idempotency_key = write_entry.idempotency_key;
  if found then
    if existing.kind = entry_kind and existing.txn_date = entry_date
       and existing.source_type is not distinct from write_entry.source_type
       and existing.source_id is not distinct from write_entry.source_id
       and existing.reverses_entry_id is not distinct from write_entry.reverses_entry_id
       and existing.approved_by is not distinct from write_entry.approved_by
       and private.sorted_lines(private.stored_lines(existing.id)) = private.sorted_lines(lines) then
      return existing.id;
    end if;
    raise exception 'Idempotency key % was already used for a different posting', idempotency_key using errcode = 'P0001';
  end if;

  -- Fail fast with a clear message; the deferred trigger below re-checks every entry at commit.
  if (select coalesce(sum((l ->> 'amount_paise')::numeric) filter (where l ->> 'side' = 'debit'), 0)
           - coalesce(sum((l ->> 'amount_paise')::numeric) filter (where l ->> 'side' = 'credit'), 0)
      from jsonb_array_elements(lines) as l) <> 0 then
    raise exception 'Journal entry does not balance: debits and credits must be equal' using errcode = 'P0001';
  end if;

  if entry_date is null then
    raise exception 'A posting needs a transaction date' using errcode = 'P0001';
  end if;
  -- Checked here too so a refused posting never reaches the document number.
  if entry_date > today then
    raise exception 'A posting cannot be dated in the future' using errcode = 'P0001';
  end if;

  if source_type is not null then
    if exists (select 1 from ledger.journal_entries e
               where e.source_type = write_entry.source_type and e.source_id = write_entry.source_id
                 and not exists (select 1 from ledger.journal_entries r where r.reverses_entry_id = e.id)) then
      raise exception '% % already has a journal entry; reverse it before posting a replacement', source_type, source_id
        using errcode = 'P0001';
    end if;
    select coalesce(max(e.source_revision), 0) + 1 into revision from ledger.journal_entries e
    where e.source_type = write_entry.source_type and e.source_id = write_entry.source_id;
  end if;

  -- The balance checks wait until the lines are in, even if the caller forced constraints to run
  -- immediately; they then run at once for this entry and go back to the default, deferred.
  set constraints ledger.journal_entries_balanced, ledger.journal_lines_balanced deferred;

  -- The period checks are in the insert trigger, private.journal_entries_stamp().
  insert into ledger.journal_entries (
    entry_no, kind, txn_date, narration, idempotency_key, source_type, source_id, source_revision,
    reverses_entry_id, created_by, approved_by
  )
  values (
    private.next_document_number('journal_entry', 'JV', entry_date), entry_kind, entry_date,
    btrim(entry_narration), write_entry.idempotency_key, write_entry.source_type, write_entry.source_id, revision,
    write_entry.reverses_entry_id, write_entry.created_by, write_entry.approved_by
  )
  returning id into new_entry;

  insert into ledger.journal_lines (entry_id, line_no, account_code, side, amount_paise, member_id, loan_id, program_id, collector_id)
  select new_entry, l.ordinality, l.value ->> 'account', (l.value ->> 'side')::ledger.entry_side,
         (l.value ->> 'amount_paise')::bigint, (l.value ->> 'member_id')::uuid, (l.value ->> 'loan_id')::uuid,
         (l.value ->> 'program_id')::uuid, (l.value ->> 'collector_id')::uuid
  from jsonb_array_elements(lines) with ordinality as l;

  set constraints ledger.journal_entries_balanced, ledger.journal_lines_balanced immediate;
  set constraints ledger.journal_entries_balanced, ledger.journal_lines_balanced deferred;
  return new_entry;
end
$$;

-- Posts one balanced entry. Lines: [{"account": "1010", "side": "debit", "amount_paise": "50000",
-- "member_id": ...}, ...]. Called only by domain functions, which check the caller themselves.
create function private.post_entry(
  entry_kind ledger.entry_kind,
  entry_date date,
  entry_narration text,
  idempotency_key text,
  source_type text,
  source_id uuid,
  entry_lines jsonb,
  created_by uuid default auth.uid(),
  approved_by uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if entry_kind = 'reversal' then
    raise exception 'Reversals are posted only by private.reverse_entry()' using errcode = 'P0001';
  end if;
  return private.write_entry(entry_kind, entry_date, entry_narration, idempotency_key, source_type, source_id,
                             entry_lines, null, created_by, approved_by);
end
$$;

-- Reverses an entry: the same lines with sides flipped, dated today. An entry is reversed at
-- most once, and a reversal is never reversed; post a new, correct entry afterwards instead (for
-- the same business record, it becomes the record's next revision). approved_by is the second
-- person PLAN 5.5 requires; the caller checks who may approve.
create function private.reverse_entry(
  original_id uuid,
  reason text,
  idempotency_key text,
  created_by uuid default auth.uid(),
  approved_by uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  original ledger.journal_entries;
  repeated uuid;
  flipped jsonb;
begin
  if reason is null or char_length(btrim(reason)) not between 3 and 250 then
    raise exception 'A reversal needs a reason' using errcode = 'P0001';
  end if;
  -- Locked, so two reversals of one entry run one after another and the second is refused.
  select * into original from ledger.journal_entries where id = original_id for update;
  if not found then
    raise exception 'There is no journal entry with that id' using errcode = 'P0001';
  end if;

  -- A repeated request (same key, same original) gets the reversal it made the first time.
  select e.id into repeated from ledger.journal_entries e
  where e.idempotency_key = reverse_entry.idempotency_key and e.reverses_entry_id = original_id
    and e.approved_by is not distinct from reverse_entry.approved_by;
  if found then
    return repeated;
  end if;

  if original.kind = 'reversal' then
    raise exception 'A reversal cannot itself be reversed; post a new entry instead' using errcode = 'P0001';
  end if;
  if exists (select 1 from ledger.journal_entries e where e.reverses_entry_id = original_id) then
    raise exception 'This journal entry has already been reversed' using errcode = 'P0001';
  end if;

  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'account', l.account_code,
           'side', case l.side when 'debit' then 'credit' else 'debit' end,
           'amount_paise', l.amount_paise::text,
           'member_id', l.member_id, 'loan_id', l.loan_id, 'program_id', l.program_id,
           'collector_id', l.collector_id
         )) order by l.line_no)
  into flipped
  from ledger.journal_lines l where l.entry_id = original_id;

  return private.write_entry(
    'reversal', (now() at time zone 'Asia/Kolkata')::date,
    'Reversal of ' || original.entry_no || ': ' || btrim(reason),
    reverse_entry.idempotency_key, null, null, flipped, original_id, created_by, approved_by
  );
end
$$;
