-- Task 2.13: refuse self-service email sign-up (threat model T16).
-- Staff accounts are created by a super admin through the auth admin API, which does not run
-- this hook (checked against the local auth server); members sign up by phone. Anything else
-- that would create a user is refused, so nobody can create email accounts, which cannot be
-- deleted later. Wired as auth.hook.before_user_created in supabase/config.jsonc; the hosted
-- project needs the same hook (docs/security/threat-model.md, "Before the hosted launch").

create function private.before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if event -> 'user' -> 'app_metadata' ->> 'provider' = 'phone' then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'Accounts cannot be created here. Members sign up with a phone number; staff are invited.'
    )
  );
end
$$;

revoke execute on function private.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function private.before_user_created(jsonb) to supabase_auth_admin;
