-- ADR-0003: a mistake is corrected by a reversal (the same lines with sides flipped) and, if
-- needed, a new entry. An entry is reversed at most once, and a reversal is never reversed.
begin;
select plan(16);

select tests.make_member('carol');
select set_config('test.original', private.post_entry(
  'contribution', date '2026-05-02', 'TEST contribution', 'test:reversal:original', null, null,
  jsonb_build_array(
    jsonb_build_object('account', '1010', 'side', 'debit', 'amount_paise', '75000'),
    jsonb_build_object('account', '2000', 'side', 'credit', 'amount_paise', '75000',
                       'member_id', (select id from public.members where user_id = tests.user_id('carol'))))
)::text, true);

select throws_ok($$select private.reverse_entry(current_setting('test.original')::uuid, '  ', 'test:reversal:1')$$,
  'P0001', 'A reversal needs a reason', 'a reversal needs a reason');
select lives_ok($$select set_config('test.reversal',
    private.reverse_entry(current_setting('test.original')::uuid, 'TEST posted to the wrong member', 'test:reversal:1')::text, true)$$,
  'an entry can be reversed');

select results_eq(
  $$select kind::text, reverses_entry_id from ledger.journal_entries where id = current_setting('test.reversal')::uuid$$,
  $$values ('reversal', current_setting('test.original')::uuid)$$,
  'the reversal is marked as one and points at the original'
);
select results_eq(
  $$select line_no, account_code, side::text, amount_paise, member_id from ledger.journal_lines
    where entry_id = current_setting('test.reversal')::uuid order by line_no$$,
  $$select line_no, account_code, case side when 'debit' then 'credit' else 'debit' end, amount_paise, member_id
    from ledger.journal_lines where entry_id = current_setting('test.original')::uuid order by line_no$$,
  'the reversal repeats every line with its side flipped'
);
select is_empty(
  $$
    select account_code, member_id from ledger.journal_lines
    where entry_id in (current_setting('test.original')::uuid, current_setting('test.reversal')::uuid)
    group by account_code, member_id
    having sum(case side when 'debit' then amount_paise else -amount_paise end) <> 0
  $$,
  'together the two entries leave every account where it was'
);
select is(
  private.reverse_entry(current_setting('test.original')::uuid, 'TEST posted to the wrong member', 'test:reversal:1'),
  current_setting('test.reversal')::uuid,
  'repeating the same reversal request returns the same reversal'
);

select throws_ok($$select private.reverse_entry(current_setting('test.original')::uuid, 'TEST again', 'test:reversal:2')$$,
  'P0001', 'This journal entry has already been reversed', 'an entry is reversed at most once');
select throws_ok($$select private.reverse_entry(current_setting('test.reversal')::uuid, 'TEST undo the undo', 'test:reversal:3')$$,
  'P0001', 'A reversal cannot itself be reversed; post a new entry instead', 'a reversal cannot be reversed');
select throws_ok(
  $$select private.post_entry('reversal', date '2026-05-03', 'TEST fake reversal', 'test:reversal:fake', null, null,
      '[{"account": "1010", "side": "credit", "amount_paise": "1"}, {"account": "3000", "side": "debit", "amount_paise": "1"}]'::jsonb)$$,
  'P0001', 'Reversals are posted only by private.reverse_entry()', 'a reversal cannot be posted by hand');

-- The database itself refuses a second reversal of the same entry, whatever path writes it.
select throws_ok(
  $$insert into ledger.journal_entries (entry_no, kind, txn_date, narration, idempotency_key, reverses_entry_id)
    values ('JV/2026-27/999997', 'reversal', date '2026-05-03', 'TEST direct second reversal', 'test:reversal:direct',
            current_setting('test.original')::uuid)$$,
  '23505', null, 'a second reversal of the same entry violates a unique constraint');

-- One business record, one live entry: a replacement for the same record waits for the reversal.
select tests.create_user('recorder');
select tests.make_staff('recorder', 'finance_officer');
select tests.create_user('approver');
select tests.make_staff('approver', 'finance_officer');
select set_config('test.sourced', private.post_entry('expense', date '2026-05-05', 'TEST stationery', 'test:sourced:1',
  'test_voucher', '00000000-0000-4000-8000-000000000521',
  '[{"account": "5100", "side": "debit", "amount_paise": "12000"}, {"account": "1010", "side": "credit", "amount_paise": "12000"}]'::jsonb,
  tests.user_id('recorder'), tests.user_id('approver'))::text, true);
select throws_ok(
  $$select private.post_entry('expense', date '2026-05-05', 'TEST stationery again', 'test:sourced:2',
      'test_voucher', '00000000-0000-4000-8000-000000000521',
      '[{"account": "5100", "side": "debit", "amount_paise": "13000"}, {"account": "1010", "side": "credit", "amount_paise": "13000"}]'::jsonb)$$,
  'P0001', 'test_voucher 00000000-0000-4000-8000-000000000521 already has a journal entry; reverse it before posting a replacement',
  'a second entry for the same record is refused while the first stands');

-- An account retired after posting still accepts the reversal of its entries.
update ledger.ledger_accounts set posting_allowed = false where code = '5100';
select throws_ok(
  format($$select private.reverse_entry(%L, 'TEST wrong amount', 'test:sourced:reversal', %L, %L)$$,
    current_setting('test.sourced'), tests.user_id('recorder'), tests.user_id('recorder')),
  '23514', null, 'the approver of a reversal must be a different person from its recorder');
select lives_ok(
  format($$select private.reverse_entry(%L, 'TEST wrong amount', 'test:sourced:reversal', %L, %L)$$,
    current_setting('test.sourced'), tests.user_id('recorder'), tests.user_id('approver')),
  'a reversal on a retired account still posts, with its approver');
select is((select approved_by from ledger.journal_entries where idempotency_key = 'test:sourced:reversal'),
  tests.user_id('approver'), 'the reversal records who approved it');
update ledger.ledger_accounts set posting_allowed = true where code = '5100';

select lives_ok(
  $$select private.post_entry('expense', date '2026-05-05', 'TEST stationery corrected', 'test:sourced:3',
      'test_voucher', '00000000-0000-4000-8000-000000000521',
      '[{"account": "5100", "side": "debit", "amount_paise": "13000"}, {"account": "1010", "side": "credit", "amount_paise": "13000"}]'::jsonb)$$,
  'after the reversal, the corrected entry for the same record posts');
select is((select source_revision from ledger.journal_entries where idempotency_key = 'test:sourced:3'), 2::smallint,
  'the corrected entry is the record''s second revision');

select * from finish();
rollback;
