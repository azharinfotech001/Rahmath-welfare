-- Phase 2.2 foundation: schemas, default privileges and shared trigger functions.
-- Conventions for every later migration are in supabase/README.md.

-- private: helper and workflow functions and internal tables. The Data API does not expose it.
-- ledger: the accounting ledger (ADR-0003). Nobody but the owner and its own functions touch it.
create schema private;
create schema ledger;

revoke all on schema private from public;
revoke all on schema ledger from public;

-- btree_gist lets an exclusion constraint compare plain columns (used to keep auditors exclusive).
create extension if not exists btree_gist with schema extensions;

-- RLS policies run with the caller's privileges and call helpers such as private.has_role(), so
-- signed-in users need USAGE on the schema. Each helper is granted EXECUTE one by one.
grant usage on schema private to authenticated;

-- Supabase grants the API roles every privilege on new objects in public. Undo that, so every
-- grant in later migrations is explicit and a forgotten grant fails closed.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
-- Functions are executable by PUBLIC by default, in every schema. Undo that too.
alter default privileges for role postgres revoke execute on functions from public;

-- Keeps updated_at honest without trusting the client.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

-- For append-only tables: rejects UPDATE and DELETE (row trigger) and TRUNCATE (statement trigger),
-- whoever the caller is, service_role included.
create function private.reject_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Used for UPDATE and DELETE on append-only tables, and for TRUNCATE everywhere: a truncate
  -- would bypass the row audit triggers.
  raise exception '% on %.% is not allowed', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end
$$;

-- Shared error codes used by every RPC:
--   42501 insufficient_privilege: the caller may not do this.
--   P0001 raise_exception: a business rule refused the request; the message says which.
