-- Auth hooks. Self-service email sign-up is refused: staff accounts are created by a super admin
-- through the admin API (which does not run this hook), and members sign up by phone. Without
-- this, anyone could create email accounts, which cannot be deleted later (threat model T16).
-- The send-SMS hook refuses every send until a provider is chosen (OPEN-QUESTIONS V2).
begin;
select plan(9);

select is(
  private.before_user_created('{"user": {"email": "x@example.com", "app_metadata": {"provider": "email"}}}'::jsonb) -> 'error' ->> 'http_code',
  '403', 'an email sign-up is refused');
select ok(
  length(private.before_user_created('{"user": {"app_metadata": {"provider": "email"}}}'::jsonb) -> 'error' ->> 'message') > 0,
  'the refusal says why');
select is(
  private.before_user_created('{"user": {"phone": "919000000009", "app_metadata": {"provider": "phone"}}}'::jsonb),
  '{}'::jsonb, 'a phone sign-up is allowed');
select is(
  private.before_user_created('{"user": {"app_metadata": {"provider": "github"}}}'::jsonb) -> 'error' ->> 'http_code',
  '403', 'any other provider is refused');
select is(
  private.before_user_created('{"user": {}}'::jsonb) -> 'error' ->> 'http_code',
  '403', 'an event without a provider is refused');

select ok(has_function_privilege('supabase_auth_admin', 'private.before_user_created(jsonb)', 'execute'),
  'the auth server may run the sign-up hook');
select ok(not has_function_privilege('authenticated', 'private.before_user_created(jsonb)', 'execute'),
  'signed-in users may not call the sign-up hook');
select ok(not has_function_privilege('anon', 'private.before_user_created(jsonb)', 'execute'),
  'anonymous callers may not call the sign-up hook');

select is(
  private.send_sms_hook('{}'::jsonb) -> 'error' ->> 'http_code',
  '503', 'no SMS is sent until a provider is chosen');

select * from finish();
rollback;
