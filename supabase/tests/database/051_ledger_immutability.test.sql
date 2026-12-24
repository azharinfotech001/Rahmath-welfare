-- ADR-0003: posted ledger rows never change. Update, delete and truncate fail for the table owner,
-- and no API role (anon, authenticated or service_role) holds any privilege on the ledger.
begin;
select plan(12);

select private.post_entry('opening_balance', date '2026-05-01', 'TEST opening balance', 'test:immutable:1', null, null,
  '[{"account": "1010", "side": "debit", "amount_paise": "250000"},
    {"account": "3000", "side": "credit", "amount_paise": "250000"}]'::jsonb);
-- Run the deferred balance check now; TRUNCATE refuses to run while trigger events are pending.
set constraints all immediate;

select throws_ok($$update ledger.journal_entries set narration = 'TEST rewritten'$$, 'P0001', null,
  'a posted entry cannot be edited, even by the owner');
select throws_ok($$delete from ledger.journal_entries$$, 'P0001', null, 'a posted entry cannot be deleted');
select throws_ok($$update ledger.journal_lines set amount_paise = 1$$, 'P0001', null, 'a posted line cannot be edited');
select throws_ok($$delete from ledger.journal_lines$$, 'P0001', null, 'a posted line cannot be deleted');
select throws_ok($$truncate ledger.journal_lines$$, 'P0001', null, 'journal lines cannot be truncated');
select throws_ok($$truncate ledger.journal_entries cascade$$, 'P0001', null, 'journal entries cannot be truncated');

select is_empty(
  $$
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'ledger' and c.relkind in ('r', 'p', 'v', 'm')
      and (has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate')
           or has_table_privilege('authenticated', c.oid, 'select, insert, update, delete, truncate')
           or has_table_privilege('service_role', c.oid, 'select, insert, update, delete, truncate'))
  $$,
  'no API role holds any privilege on a ledger table'
);
select ok(not has_schema_privilege('service_role', 'ledger', 'usage'), 'service_role cannot even see the ledger schema');

select tests.as_service_role();
select throws_ok($$update ledger.journal_lines set amount_paise = 1$$, '42501', null,
  'service_role cannot edit ledger lines');
reset role;
select tests.create_user('reader');
select tests.authenticate_as('reader', 'aal2');
select throws_ok($$select count(*) from ledger.journal_lines$$, '42501', null, 'a signed-in user cannot read the ledger');
reset role;

-- A closed period stays closed.
insert into ledger.accounting_periods (financial_year, starts_on, ends_on, closed_at)
values ('2024-25', date '2024-04-01', date '2025-03-31', now());
select throws_ok($$update ledger.accounting_periods set closed_at = null where financial_year = '2024-25'$$,
  'P0001', 'A closed accounting period cannot be reopened or changed', 'a closed period cannot be reopened');
select throws_ok($$delete from ledger.accounting_periods where financial_year = '2024-25'$$,
  'P0001', null, 'accounting periods are never deleted');

select * from finish();
rollback;
