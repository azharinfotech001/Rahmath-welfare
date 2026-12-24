-- Phase 2.11 notification outbox, in-app only.
-- Domain functions enqueue in the same transaction as the change they announce. A worker marks
-- in-app messages delivered. SMS, email and push wait for providers (OPEN-QUESTIONS V2 and V3);
-- until then the table refuses them rather than pretending to send.
-- Messages store a template key and parameters, never rendered text, so a lock-screen preview
-- can later show a neutral line without personal or financial details.

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete restrict,
  channel public.notification_channel not null default 'in_app' check (channel = 'in_app'),
  template_key text not null check (template_key ~ '^[a-z][a-z0-9_.]{2,79}$'),
  params jsonb not null default '{}'::jsonb check (jsonb_typeof(params) = 'object'),
  status public.notification_status not null default 'pending',
  attempts smallint not null default 0 check (attempts >= 0),
  last_error text check (last_error is null or char_length(last_error) <= 500),
  available_at timestamptz not null default now(),
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = 'delivered') = (delivered_at is not null)),
  check (read_at is null or delivered_at is not null)
);
create index notification_outbox_recipient on public.notification_outbox (recipient_id, created_at desc);
create index notification_outbox_pending on public.notification_outbox (available_at) where status = 'pending';

create trigger notification_outbox_no_truncate before truncate on public.notification_outbox
  for each statement execute function private.reject_change();

alter table public.notification_outbox enable row level security;
grant select on public.notification_outbox to authenticated;

create policy notification_outbox_read_own on public.notification_outbox for select to authenticated
  using (recipient_id = (select auth.uid()) and status = 'delivered');

-- Called by domain functions only; no API role can execute it.
create function private.enqueue_notification(recipient uuid, template text, template_params jsonb default '{}')
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.notification_outbox (recipient_id, template_key, params)
  values (recipient, template, template_params)
  returning id
$$;

-- The worker. SKIP LOCKED lets several workers run without handing out the same message twice.
-- Run on a schedule with the service role; returns how many messages it delivered.
create function private.deliver_in_app_notifications(batch_size integer default 100)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  delivered integer;
begin
  with due as (
    select id from public.notification_outbox
    where status = 'pending' and channel = 'in_app' and available_at <= now()
    order by available_at
    limit least(greatest(batch_size, 1), 1000)
    for update skip locked
  )
  update public.notification_outbox n
  set status = 'delivered', delivered_at = now(), attempts = n.attempts + 1
  from due
  where n.id = due.id;
  get diagnostics delivered = row_count;
  return delivered;
end
$$;

grant usage on schema private to service_role;
grant execute on function private.deliver_in_app_notifications(integer) to service_role;

create function public.mark_notification_read(notification_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to read notifications' using errcode = '42501';
  end if;
  update public.notification_outbox
  set read_at = now()
  where id = notification_id and recipient_id = auth.uid() and status = 'delivered' and read_at is null;
end
$$;

grant execute on function public.mark_notification_read(uuid) to authenticated;
