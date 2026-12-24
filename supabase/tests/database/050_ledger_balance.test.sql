-- ADR-0003: every journal entry balances, has at least two lines, and is sealed when its
-- transaction ends. Postings go only through private.post_entry(), which no API role can call.
begin;
select plan(30);

select tests.make_member('carol');
select tests.create_user('collector');
select tests.make_staff('collector', 'collection_officer');
select set_config('test.carol', (select id::text from public.members where user_id = tests.user_id('carol')), true);

-- A helper for the line arrays below.
create function pg_temp.line(account text, side text, amount text, member uuid default null)
returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('account', account, 'side', side, 'amount_paise', amount, 'member_id', member))
$$;

-- The happy path.
select lives_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST opening balance', 'test:opening:1', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '1000000'), pg_temp.line('3000', 'credit', '1000000')))$$,
  'a balanced two-line entry posts');
select matches((select entry_no from ledger.journal_entries where idempotency_key = 'test:opening:1'),
  '^JV/2026-27/[0-9]{6}$', 'each entry gets a journal number in its financial year');
select is((select count(*) from ledger.journal_lines l join ledger.journal_entries e on e.id = l.entry_id
           where e.idempotency_key = 'test:opening:1'), 2::bigint, 'both lines are stored');

-- Shape and amounts.
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST unbalanced', 'test:unbalanced', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '10000'), pg_temp.line('3000', 'credit', '9999')))$$,
  'P0001', null, 'an unbalanced entry is refused');
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST one line', 'test:one-line', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '10000')))$$,
  'P0001', 'A journal entry needs at least two lines', 'a single-line entry is refused');
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST no lines', 'test:no-lines', null, null, '[]'::jsonb)$$,
  'P0001', 'A journal entry needs at least two lines', 'an entry with no lines is refused');
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST zero', 'test:zero', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '0'), pg_temp.line('3000', 'credit', '0')))$$,
  'P0001', null, 'a zero amount is refused');
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST negative', 'test:negative', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '-500'), pg_temp.line('3000', 'credit', '-500')))$$,
  'P0001', null, 'a negative amount is refused');
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST fraction', 'test:fraction', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '10.5'), pg_temp.line('3000', 'credit', '10.5')))$$,
  'P0001', null, 'amounts are whole paise');
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST side', 'test:side', null, null,
      jsonb_build_array(pg_temp.line('1010', 'left', '100'), pg_temp.line('3000', 'credit', '100')))$$,
  'P0001', null, 'a line is either a debit or a credit');

-- Accounts and their dimensions.
select throws_ok(
  $$select private.post_entry('opening_balance', date '2026-05-01', 'TEST unknown account', 'test:unknown', null, null,
      jsonb_build_array(pg_temp.line('9999', 'debit', '100'), pg_temp.line('3000', 'credit', '100')))$$,
  'P0001', 'There is no ledger account 9999', 'an unknown account is refused');
select throws_ok(
  $$select private.post_entry('contribution', date '2026-05-01', 'TEST contribution', 'test:no-member', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '50000'), pg_temp.line('2000', 'credit', '50000')))$$,
  'P0001', 'Account 2000 needs a member on every line', 'a member account needs the member');
select throws_ok(
  format($$select private.post_entry('opening_balance', date '2026-05-01', 'TEST stray member', 'test:stray', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '100', %L), pg_temp.line('3000', 'credit', '100')))$$,
    current_setting('test.carol')),
  'P0001', 'Account 1010 does not take a member', 'accounts without a member dimension refuse one');
select throws_ok(
  format($$select private.post_entry('contribution', date '2026-05-01', 'TEST savings', 'test:savings', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '100'), pg_temp.line('2100', 'credit', '100', %L)))$$,
    current_setting('test.carol')),
  'P0001', 'Account 2100 does not accept postings', 'authorized savings stays blocked');
select lives_ok(
  format($$select private.post_entry('contribution', date '2026-05-02', 'TEST contribution', 'test:contribution:1',
      'test_receipt', '00000000-0000-4000-8000-000000000501',
      jsonb_build_array(pg_temp.line('1010', 'debit', '50000'), pg_temp.line('2000', 'credit', '50000', %L)))$$,
    current_setting('test.carol')),
  'a member contribution posts with the member on its line');

-- Idempotency: the same key and the same posting return the same entry; a different posting fails.
select is(
  private.post_entry('contribution', date '2026-05-02', 'TEST contribution', 'test:contribution:1',
    'test_receipt', '00000000-0000-4000-8000-000000000501',
    jsonb_build_array(pg_temp.line('1010', 'debit', '50000'), pg_temp.line('2000', 'credit', '50000', current_setting('test.carol')::uuid))),
  (select id from ledger.journal_entries where idempotency_key = 'test:contribution:1'),
  'repeating a posting with the same key returns the original entry'
);
select throws_ok(
  format($$select private.post_entry('contribution', date '2026-05-02', 'TEST contribution', 'test:contribution:1',
      'test_receipt', '00000000-0000-4000-8000-000000000501',
      jsonb_build_array(pg_temp.line('1010', 'debit', '60000'), pg_temp.line('2000', 'credit', '60000', %L)))$$,
    current_setting('test.carol')),
  'P0001', 'Idempotency key test:contribution:1 was already used for a different posting',
  'a key reused for a different posting is refused');
select is(
  private.post_entry('contribution', date '2026-05-02', 'TEST contribution', 'test:contribution:1',
    'test_receipt', '00000000-0000-4000-8000-000000000501',
    jsonb_build_array(pg_temp.line('2000', 'credit', '50000', current_setting('test.carol')::uuid), pg_temp.line('1010', 'debit', '50000'))),
  (select id from ledger.journal_entries where idempotency_key = 'test:contribution:1'),
  'a retry that lists the same lines in another order is still recognised'
);

-- Accounts whose loan or program tables do not exist yet stay closed to postings.
select throws_ok(
  $$select private.post_entry('welfare_distribution', date '2026-05-01', 'TEST program', 'test:program', null, null,
      '[{"account": "5000", "side": "debit", "amount_paise": "100", "program_id": "00000000-0000-4000-8000-000000000999"},
        {"account": "1010", "side": "credit", "amount_paise": "100"}]'::jsonb)$$,
  'P0001', 'Account 5000 does not accept postings', 'no posting to a program account before programs exist');

-- Cash in hand is tracked per collecting staff member.
select throws_ok(
  format($$select private.post_entry('contribution', date '2026-05-03', 'TEST cash', 'test:cash:member', null, null,
      jsonb_build_array(jsonb_build_object('account', '1000', 'side', 'debit', 'amount_paise', '100', 'collector_id', %L),
                        pg_temp.line('2000', 'credit', '100', %L)))$$,
    tests.user_id('carol'), current_setting('test.carol')),
  'P0001', 'Cash can only be held by an active staff member', 'a member cannot be recorded as holding cash');
select lives_ok(
  format($$select private.post_entry('contribution', date '2026-05-03', 'TEST cash', 'test:cash:staff', null, null,
      jsonb_build_array(jsonb_build_object('account', '1000', 'side', 'debit', 'amount_paise', '100', 'collector_id', %L),
                        pg_temp.line('2000', 'credit', '100', %L)))$$,
    tests.user_id('collector'), current_setting('test.carol')),
  'cash collected by a staff member posts');

-- Dates and periods.
select throws_ok(
  $$select private.post_entry('opening_balance', ((now() at time zone 'Asia/Kolkata')::date + 1), 'TEST future', 'test:future', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '100'), pg_temp.line('3000', 'credit', '100')))$$,
  'P0001', 'A posting cannot be dated in the future', 'future-dated postings are refused');
insert into ledger.accounting_periods (financial_year, starts_on, ends_on, closed_at)
values ('2025-26', date '2025-04-01', date '2026-03-31', now());
select throws_ok(
  $$select private.post_entry('opening_balance', date '2025-12-01', 'TEST closed', 'test:closed', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '100'), pg_temp.line('3000', 'credit', '100')))$$,
  'P0001', 'The 2025-26 accounting period is closed', 'postings into a closed period are refused');
select throws_ok(
  $$select private.post_entry('opening_balance', date '2024-05-01', 'TEST before closed', 'test:before-closed', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '100'), pg_temp.line('3000', 'credit', '100')))$$,
  'P0001', 'The 2025-26 accounting period is closed',
  'nothing can be posted into an earlier year either, which would change the closed year''s balances');
select throws_ok(
  $$update ledger.accounting_periods set closed_at = now() where financial_year = '2026-27'$$,
  'P0001', 'An accounting period can only be closed after it ends', 'the current year cannot be closed');
insert into ledger.accounting_periods (financial_year, starts_on, ends_on) values ('2022-23', date '2022-04-01', date '2023-03-31');
select throws_ok(
  $$insert into ledger.accounting_periods (financial_year, starts_on, ends_on, closed_at)
    values ('2023-24', date '2023-04-01', date '2024-03-31', now())$$,
  'P0001', 'Close the earlier accounting periods first', 'periods close in order');

-- A caller that forced constraint checks to run immediately can still post.
savepoint immediate_checks;
set constraints all immediate;
select lives_ok(
  $$select private.post_entry('opening_balance', date '2026-05-04', 'TEST immediate', 'test:immediate', null, null,
      jsonb_build_array(pg_temp.line('1010', 'debit', '100'), pg_temp.line('3000', 'credit', '100')))$$,
  'posting works after SET CONSTRAINTS ALL IMMEDIATE');
rollback to savepoint immediate_checks;

-- The balance and sealing checks hold even for direct inserts by the table owner.
savepoint direct;
insert into ledger.journal_entries (entry_no, kind, txn_date, narration, idempotency_key)
values ('JV/2026-27/999999', 'opening_balance', date '2026-05-01', 'TEST direct', 'test:direct');
insert into ledger.journal_lines (entry_id, line_no, account_code, side, amount_paise)
select id, 1, '1010', 'debit', 100 from ledger.journal_entries where idempotency_key = 'test:direct';
select throws_ok('set constraints all immediate', 'P0001', null,
  'a directly inserted entry that does not balance fails when its transaction ends');
rollback to savepoint direct;

-- An entry from an earlier transaction is sealed: no lines can be added to it.
savepoint sealing;
set local session_replication_role = replica;
insert into ledger.journal_entries (entry_no, kind, txn_date, narration, idempotency_key, created_xid)
values ('JV/2026-27/999998', 'opening_balance', date '2026-05-01', 'TEST old entry', 'test:old', '1'::xid8);
set local session_replication_role = origin;
select throws_ok(
  $$insert into ledger.journal_lines (entry_id, line_no, account_code, side, amount_paise)
    select id, 9, '1010', 'debit', 100 from ledger.journal_entries where idempotency_key = 'test:old'$$,
  'P0001', 'Lines can only be added in the transaction that created their journal entry',
  'a balanced pair cannot be appended to an old entry');
rollback to savepoint sealing;

select is_empty(
  $$
    select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('private', 'ledger') and p.proname in ('post_entry', 'reverse_entry', 'write_entry')
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')
           or has_function_privilege('service_role', p.oid, 'execute'))
  $$,
  'no API role can post to the ledger directly'
);

select * from finish();
rollback;
