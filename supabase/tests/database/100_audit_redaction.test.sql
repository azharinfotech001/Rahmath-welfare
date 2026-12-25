-- Every audited table records each insert, update and delete, and the audit log never holds the
-- columns the allowlists leave out.
begin;
select plan(13);

select is_empty(
  $$
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and c.relname not in ('audit_logs', 'notification_outbox')
      and not exists (
        select 1 from pg_trigger t
        where t.tgrelid = c.oid and t.tgfoid = 'private.audit_row'::regproc and not t.tgisinternal
      )
  $$,
  'every table except the audit log itself and the notification outbox has an audit trigger'
);

select tests.make_member('carol');

select ok(
  (select count(distinct table_name) from public.audit_logs
   where table_name in ('public.profiles', 'public.members', 'public.membership_applications',
                        'public.memberships', 'public.member_documents', 'public.consents')
     and action = 'insert') = 6,
  'creating a member writes an audit row for every table involved'
);

update public.members set district = 'Hyderabad', address_line = 'TEST new address'
where user_id = tests.user_id('carol');
select ok(
  exists (select 1 from public.audit_logs
          where table_name = 'public.members' and action = 'update'
            and old_values ->> 'district' = 'Karimnagar' and new_values ->> 'district' = 'Hyderabad'),
  'an update records old and new values of allowlisted columns'
);

delete from public.member_documents where owner_id = tests.user_id('carol');
select ok(
  exists (select 1 from public.audit_logs
          where table_name = 'public.member_documents' and action = 'delete' and new_values is null
            and old_values ->> 'owner_id' = tests.user_id('carol')::text),
  'a delete records the old row'
);

select is_empty(
  $$
    select id from public.audit_logs
    where coalesce(old_values, '{}') ?| array['date_of_birth', 'address_line', 'pin_code', 'storage_path',
                                              'sha256', 'review_note', 'params']
       or coalesce(new_values, '{}') ?| array['date_of_birth', 'address_line', 'pin_code', 'storage_path',
                                              'sha256', 'review_note', 'params']
  $$,
  'no audit row contains a redacted column'
);

select is_empty(
  $$
    select id from public.audit_logs
    where table_name in ('public.members', 'public.membership_applications', 'public.memberships')
      and (coalesce(old_values, '{}') ?| array['full_name', 'occupation', 'decision_reason', 'status_reason']
           or coalesce(new_values, '{}') ?| array['full_name', 'occupation', 'decision_reason', 'status_reason'])
  $$,
  'member audit rows hold no names, occupations or free-text reasons'
);

select is_empty(
  $$select id from public.audit_logs where old_values::text ilike '%TEST address%' or new_values::text ilike '%TEST address%'$$,
  'no audit row contains an address value under any key'
);

-- The audit row names the database role the change came in through, not the trigger's owner.
select is(
  (select db_role from public.audit_logs where table_name = 'public.members' and action = 'update'
   order by id desc limit 1),
  'postgres', 'a direct SQL change records the postgres role'
);
select tests.authenticate_as('carol', 'aal1');
select public.update_my_profile('TEST Carol', 'te');
reset role;
select is(
  (select db_role from public.audit_logs where table_name = 'public.profiles' and action = 'update'
     and record_id = tests.user_id('carol')::text order by id desc limit 1),
  'authenticated', 'a change through the API records the authenticated role'
);
select is(
  (select actor_aal from public.audit_logs where table_name = 'public.profiles' and action = 'update'
     and record_id = tests.user_id('carol')::text order by id desc limit 1),
  'aal1', 'the audit row records the MFA level of the session'
);

select throws_ok($$update public.audit_logs set table_name = 'rewritten'$$, 'P0001', null,
  'audit rows cannot be edited, even by the owner');
select throws_ok($$delete from public.audit_logs$$, 'P0001', null, 'audit rows cannot be deleted, even by the owner');
select throws_ok($$truncate public.audit_logs$$, 'P0001', null, 'the audit log cannot be truncated');

select * from finish();
rollback;
