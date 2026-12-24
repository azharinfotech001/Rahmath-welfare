-- Phase 2.5 audit log: one append-only table, filled by a generic row trigger.
-- Each audited table passes its primary-key column and an allowlist of columns as trigger
-- arguments. Only allowlisted columns are copied, so personal details (dates of birth, addresses,
-- document paths and hashes, message parameters) never reach the audit log.

create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  -- No foreign keys: an audit row must outlive anything it describes.
  actor_id uuid,
  actor_aal text,
  -- The role the request came in as (authenticated, service_role), or the login role for direct SQL.
  db_role text not null default coalesce(nullif(current_setting('role', true), 'none'), session_user),
  action text not null check (action in ('insert', 'update', 'delete')),
  table_name text not null,
  record_id text not null,
  old_values jsonb,
  new_values jsonb,
  check (old_values is null or jsonb_typeof(old_values) = 'object'),
  check (new_values is null or jsonb_typeof(new_values) = 'object')
);

comment on table public.audit_logs is
  'Append-only record of every change to audited tables. Holds allowlisted columns only.';

create index audit_logs_record on public.audit_logs (table_name, record_id, occurred_at desc);
create index audit_logs_actor on public.audit_logs (actor_id, occurred_at desc);
create index audit_logs_occurred on public.audit_logs (occurred_at desc);

create trigger audit_logs_no_update_delete
  before update or delete on public.audit_logs
  for each row execute function private.reject_change();
create trigger audit_logs_no_truncate
  before truncate on public.audit_logs
  for each statement execute function private.reject_change();

alter table public.audit_logs enable row level security;

-- Copies only the listed keys of a row. A missing row stays null.
create function private.pick_columns(source jsonb, keys text[])
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when source is null then null
    else (
      select coalesce(jsonb_object_agg(key, source -> key), '{}'::jsonb)
      from unnest(keys) as key
      where source ? key
    )
  end
$$;

-- Trigger arguments: the primary-key column, then every other column that may be copied.
create function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  key_column text := tg_argv[0];
  allowed text[] := tg_argv[0:tg_nargs - 1];
  old_row jsonb;
  new_row jsonb;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    old_row := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    new_row := to_jsonb(new);
  end if;

  -- current_user here would be this function's owner, so the role is read from the session.
  insert into public.audit_logs (actor_id, actor_aal, db_role, action, table_name, record_id, old_values, new_values)
  values (
    auth.uid(),
    auth.jwt() ->> 'aal',
    coalesce(nullif(current_setting('role', true), 'none'), session_user),
    lower(tg_op),
    tg_table_schema || '.' || tg_table_name,
    coalesce(new_row, old_row) ->> key_column,
    private.pick_columns(old_row, allowed),
    private.pick_columns(new_row, allowed)
  );
  return null;
end
$$;
