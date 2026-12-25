-- Invariants that every migration must keep. They scan the catalog, so a new table, view or
-- function that breaks a rule fails here without anyone writing a test for it.
begin;
select plan(14);

-- Schemas
select has_schema('private', 'private schema exists');
select has_schema('ledger', 'ledger schema exists');
select ok(
  not has_schema_privilege('anon', 'private', 'usage')
  and not has_schema_privilege('anon', 'ledger', 'usage'),
  'anon cannot use the private or ledger schema'
);
select ok(
  not has_schema_privilege('authenticated', 'ledger', 'usage'),
  'signed-in users cannot use the ledger schema'
);

-- Default privileges: a table or function created by a migration starts with no API access.
create table public.zz_probe (id int primary key);
create function public.zz_probe_fn() returns int language sql as 'select 1';
select ok(
  not has_table_privilege('anon', 'public.zz_probe', 'select, insert, update, delete')
  and not has_table_privilege('authenticated', 'public.zz_probe', 'select, insert, update, delete'),
  'new tables grant nothing to anon or authenticated by default'
);
select ok(
  not has_function_privilege('anon', 'public.zz_probe_fn()', 'execute')
  and not has_function_privilege('authenticated', 'public.zz_probe_fn()', 'execute'),
  'new functions are not executable by anon, authenticated or PUBLIC by default'
);
drop function public.zz_probe_fn();
drop table public.zz_probe;

-- Catalog scans over the schemas this project owns.
select is_empty(
  $$
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private', 'ledger') and c.relkind in ('r', 'p')
      and not c.relrowsecurity
  $$,
  'every table has row level security enabled'
);

select is_empty(
  $$
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and not exists (
        select 1 from pg_trigger t
        where t.tgrelid = c.oid and not t.tgisinternal
          and (t.tgtype & 32) <> 0  -- a TRUNCATE trigger
      )
  $$,
  'every public table rejects TRUNCATE, which row audit triggers would not see'
);

select is_empty(
  $$
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
  $$,
  'anon has no privilege on any public table or view'
);

select is_empty(
  $$
    select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private', 'ledger')
      and has_function_privilege('anon', p.oid, 'execute')
  $$,
  'anon cannot execute any project function'
);

select is_empty(
  $$
    select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private', 'ledger')
      and exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where a.grantee = 0 and a.privilege_type = 'EXECUTE')
  $$,
  'no project function is executable by PUBLIC'
);

select is_empty(
  $$
    select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private', 'ledger') and p.prosecdef
      and not coalesce(p.proconfig @> array['search_path=""'], false)
  $$,
  'every security definer function pins search_path to empty'
);

select is_empty(
  $$
    select c.conrelid::regclass::text || ' (' || c.conname || ')'
    from pg_constraint c join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'f' and n.nspname in ('public', 'private', 'ledger')
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid
          and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] = c.conkey
      )
  $$,
  'every foreign key has an index starting with its columns'
);

select is_empty(
  $$
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and not coalesce(c.reloptions @> array['security_invoker=true'], false)
  $$,
  'every public view is security_invoker'
);

select * from finish();
rollback;
