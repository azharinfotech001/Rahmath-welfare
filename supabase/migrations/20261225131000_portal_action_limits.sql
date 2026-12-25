-- Limits on what the member portal lets anyone repeat (threat model T29).
--
-- Supabase Auth limits SMS per number and requests per address, but every portal request reaches
-- it from the web server's one address, so its address limit would lock everyone out at once and
-- its number limit lets one person spend the society's SMS quota across many numbers. The web
-- server therefore asks this function first, for each step, with two keys:
--   subject: a keyed hash (HMAC-SHA256, server secret) of the phone number or the user id;
--   client:  a keyed hash of the client's address (x-forwarded-for, set by the host).
-- The counters are used in this order, and the first refusal stops the count:
--   1. the client, so a client over its own limit uses up nothing of the numbers it names;
--   2. for sign-in codes, the number and client together, so one client alone cannot lock a
--      member out;
--   3. the subject, a ceiling however many clients ask.
-- Keys must be 64 hex characters; the web server never sends a number or address in clear.
-- The limits are technical safeguards, not society policy. They cover only the web server: the
-- publishable key can call Supabase Auth directly, so a CAPTCHA (OPEN-QUESTIONS V8) and the hosted
-- Auth rate limits are still needed.

create function public.allow_portal_action(action text, subject_key text, client_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  client_hits integer;
  pair_hits integer;
  subject_hits integer;
  window_seconds integer;
begin
  case allow_portal_action.action
    when 'send_code' then client_hits := 20; pair_hits := 5; subject_hits := 10; window_seconds := 3600;
    when 'check_code' then client_hits := 30; pair_hits := 10; subject_hits := 50; window_seconds := 900;
    when 'upload' then client_hits := 60; pair_hits := null; subject_hits := 30; window_seconds := 3600;
    when 'save' then client_hits := 120; pair_hits := null; subject_hits := 60; window_seconds := 3600;
    else raise exception 'Unknown portal action' using errcode = 'P0001';
  end case;
  if subject_key is null or subject_key !~ '^[0-9a-f]{64}$' or client_key is null or client_key !~ '^[0-9a-f]{64}$' then
    raise exception 'Keys must be SHA-256 hashes in hex' using errcode = 'P0001';
  end if;
  if not private.consume_rate_limit(action || ':client:' || client_key, client_hits, window_seconds) then
    return false;
  end if;
  if pair_hits is not null and not private.consume_rate_limit(
    action || ':pair:' || encode(sha256(convert_to(subject_key || client_key, 'UTF8')), 'hex'),
    pair_hits, window_seconds
  ) then
    return false;
  end if;
  return private.consume_rate_limit(action || ':subject:' || subject_key, subject_hits, window_seconds);
end
$$;

revoke execute on function public.allow_portal_action(text, text, text) from public, anon, authenticated;
grant execute on function public.allow_portal_action(text, text, text) to service_role;

-- Old windows are swept when a new one opens. Two sweeps at once could wait on each other's fresh
-- counter rows, so a sweep skips rows another transaction holds and takes a bounded batch.
create or replace function private.consume_rate_limit(bucket text, max_hits integer, window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  started timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  used integer;
begin
  insert into private.rate_limit_windows as w (bucket, window_start, hits)
  values (consume_rate_limit.bucket, started, 1)
  on conflict on constraint rate_limit_windows_pkey do update set hits = w.hits + 1
  returning w.hits into used;
  if used = 1 then
    delete from private.rate_limit_windows w
    where (w.bucket, w.window_start) in (
      select o.bucket, o.window_start
      from private.rate_limit_windows o
      where o.window_start < now() - interval '1 day'
      limit 1000
      for update skip locked
    );
  end if;
  return used <= max_hits;
end
$$;
