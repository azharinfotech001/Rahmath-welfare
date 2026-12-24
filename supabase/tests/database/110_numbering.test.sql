-- Document numbers are gapless and unique per financial year (April to March), including when a
-- transaction rolls back and when two sessions ask at the same moment.
begin;
select plan(15);

select is(private.financial_year(date '2026-03-31'), '2025-26', '31 March belongs to the previous financial year');
select is(private.financial_year(date '2026-04-01'), '2026-27', '1 April starts a new financial year');
select is(private.financial_year(date '2099-12-31'), '2099-00', 'the century rolls over in the short year');

select is(private.next_document_number('test_receipt', 'RCP', date '2026-05-01'), 'RCP/2026-27/000001', 'the first number is 1');
select is(private.next_document_number('test_receipt', 'RCP', date '2026-05-02'), 'RCP/2026-27/000002', 'numbers follow on');
select is(private.next_document_number('test_receipt', 'RCP', date '2027-04-01'), 'RCP/2027-28/000001',
  'each financial year starts again at 1');

-- A rolled-back number is given back, so the sequence has no gap.
savepoint before_failure;
select private.next_document_number('test_receipt', 'RCP', date '2026-05-03');
rollback to savepoint before_failure;
select is(private.next_document_number('test_receipt', 'RCP', date '2026-05-03'), 'RCP/2026-27/000003',
  'a number from a rolled-back transaction is reused');

select throws_ok($$select private.next_document_number('test_receipt', 'rcp1')$$, 'P0001', null,
  'prefixes must be capital letters');
select throws_ok($$select private.next_document_number('test_receipt', null)$$, 'P0001', null,
  'a missing prefix is refused instead of issuing an empty number');

-- Each prefix belongs to one kind of document, so two kinds can never print the same number.
select throws_ok($$select private.next_document_number('test_other', 'RCP', date '2026-05-01')$$, 'P0001',
  'Prefix RCP already belongs to another kind of document', 'a prefix cannot be shared by two kinds of document');
select throws_ok($$select private.next_document_number('test_receipt', 'RCT', date '2026-05-01')$$, 'P0001',
  'Documents of kind test_receipt use the prefix RCP', 'a kind of document keeps its prefix');

-- Six digits a year: past 999999 the function refuses rather than printing a duplicate.
update private.document_sequences set last_value = 999999
where sequence_key = 'test_receipt' and financial_year = '2026-27';
select throws_ok($$select private.next_document_number('test_receipt', 'RCP', date '2026-05-04')$$, 'P0001',
  'No more test_receipt numbers are available for 2026-27', 'the counter never wraps into a duplicate');

select ok(
  not has_function_privilege('authenticated', 'private.next_document_number(text, text, date)', 'execute'),
  'signed-in users cannot draw numbers directly'
);

-- Two real sessions through dblink. Session one holds the counter row; session two waits for it
-- and then receives the next number, never the same one. These rows are committed, so the key is
-- unique to this test and removed at the end.
create extension if not exists dblink with schema extensions;
-- dblink needs a password-checked connection: loopback is "trust" inside the Supabase container,
-- so connect to the server's own network address instead (local default password).
select set_config('test.dsn', format('dbname=postgres user=postgres password=postgres host=%s port=%s',
  host(inet_server_addr()), current_setting('port')), true);
select extensions.dblink_connect('one', current_setting('test.dsn'));
select extensions.dblink_connect('two', current_setting('test.dsn'));
select extensions.dblink_exec('one', 'begin');
select * from extensions.dblink('one', $$select private.next_document_number('test_concurrent', 'CON', date '2026-05-01')$$) as t(n text);
select extensions.dblink_send_query('two', $$select private.next_document_number('test_concurrent', 'CON', date '2026-05-01')$$);
select pg_sleep(0.3);
select is(extensions.dblink_is_busy('two'), 1, 'the second session waits while the first holds the counter');
select extensions.dblink_exec('one', 'commit');
select is(
  (select n from extensions.dblink_get_result('two') as t(n text)),
  'CON/2026-27/000002',
  'the second session gets the next number once the first commits'
);
select * from extensions.dblink_get_result('two') as t(n text);
select extensions.dblink_exec('one', $$delete from private.document_sequences where sequence_key = 'test_concurrent'$$);
select extensions.dblink_exec('one', $$delete from private.document_prefixes where sequence_key = 'test_concurrent'$$);
select extensions.dblink_disconnect('one');
select extensions.dblink_disconnect('two');

select * from finish();
rollback;
