-- Phase 2.12 auth hooks.
-- Send-SMS hook, wired in supabase/config.jsonc. There is no SMS provider until OPEN-QUESTIONS V2
-- is decided, so the hook refuses every send with a clear error instead of pretending a code was
-- sent. The local demo numbers in config.jsonc (test_otp) never reach the hook.
-- Phase 3 replaces this with a hook that calls the chosen DLT-registered provider.

create function private.send_sms_hook(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 503,
      'message', 'SMS sign-in codes cannot be sent yet: no SMS provider is set up.'
    )
  );
end
$$;

grant usage on schema private to supabase_auth_admin;
grant execute on function private.send_sms_hook(jsonb) to supabase_auth_admin;
