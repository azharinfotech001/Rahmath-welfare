-- Limits on what the member portal lets anyone repeat (threat model T29): sending and checking
-- sign-in codes, uploading documents and saving the application. The web server calls
-- allow_portal_action() with the service role before each step, with keyed hashes (HMAC) of the
-- phone number or user and of the client's address; the counters never hold either in clear.
--
-- Order matters: a client over its own limit is refused before anything else is counted, so it
-- cannot use up the allowance of numbers it names. Sign-in codes are also counted per number and
-- client together, so one client cannot lock a member out on its own.
begin;
select plan(22);

-- A key that stands in for a hash: 64 hex characters derived from a label.
create function tests.k(label text) returns text language sql immutable
  as $$ select encode(sha256(convert_to(label, 'UTF8')), 'hex') $$;
grant execute on function tests.k(text) to public;

select tests.create_user('member', '919000000401');
select tests.authenticate_as('member');
select throws_ok($$select public.allow_portal_action('send_code', tests.k('a'), tests.k('1'))$$,
  '42501', null, 'signed-in users cannot call it');
select tests.as_anon();
select throws_ok($$select public.allow_portal_action('send_code', tests.k('a'), tests.k('1'))$$,
  '42501', null, 'anonymous callers cannot call it');

select tests.as_service_role();
select throws_ok($$select public.allow_portal_action('anything', tests.k('a'), tests.k('1'))$$,
  'P0001', 'Unknown portal action', 'only the listed actions are counted');
select throws_ok($$select public.allow_portal_action('send_code', '+919000000401', tests.k('1'))$$,
  'P0001', 'Keys must be SHA-256 hashes in hex', 'a raw phone number is refused as a key');
select throws_ok($$select public.allow_portal_action('send_code', tests.k('a'), null)$$,
  'P0001', 'Keys must be SHA-256 hashes in hex', 'both keys are required');

-- Sending codes: 5 per number and client, 10 per number, 20 per client, an hour.
select is((select count(*)::int from generate_series(1, 6) s
           where public.allow_portal_action('send_code', tests.k('number-a') || left(s::text, 0), tests.k('client-1'))),
  5, 'one client gets five codes for one number');
select is(public.allow_portal_action('send_code', tests.k('number-a'), tests.k('client-2')),
  true, 'another client can still ask for that number: one client alone cannot lock a member out');
select is((select count(*)::int from generate_series(1, 12) s
           where public.allow_portal_action('send_code', tests.k('number-b'), tests.k('spread-' || s))),
  10, 'a number gets at most ten codes an hour, however many clients ask');
select is((select count(*)::int from generate_series(1, 25) s
           where public.allow_portal_action('send_code', tests.k('many-' || s), tests.k('client-3'))),
  20, 'one client gets twenty codes an hour across numbers');
select is(public.allow_portal_action('send_code', tests.k('number-z'), tests.k('client-3')),
  false, 'and is then refused for any number');
reset role;
select is((select count(*)::int from private.rate_limit_windows
           where bucket in ('send_code:subject:' || tests.k('number-z'),
                            'send_code:pair:' || encode(sha256(convert_to(tests.k('number-z') || tests.k('client-3'), 'UTF8')), 'hex'))),
  0, 'a refused client uses up nothing of the number it named');
select tests.as_service_role();
select is((select count(*)::int from generate_series(1, 5) s
           where public.allow_portal_action('send_code', tests.k('number-z') || left(s::text, 0), tests.k('client-4'))),
  5, 'so that number still has its full allowance');

-- Checking codes: 10 per number and client, 50 per number, 30 per client, in 15 minutes.
select is((select count(*)::int from generate_series(1, 12) s
           where public.allow_portal_action('check_code', tests.k('number-c') || left(s::text, 0), tests.k('client-5'))),
  10, 'one client gets ten tries at one number''s code');
select is((select count(*)::int from generate_series(1, 60) s
           where public.allow_portal_action('check_code', tests.k('number-d'), tests.k('guess-' || s))),
  50, 'a number''s code can be tried at most fifty times, however many clients try');
select is((select count(*)::int from generate_series(1, 35) s
           where public.allow_portal_action('check_code', tests.k('try-' || s), tests.k('client-6'))),
  30, 'one client gets thirty tries across numbers');

-- Uploads and saves, per member and per client, an hour.
select is((select count(*)::int from generate_series(1, 31) s
           where public.allow_portal_action('upload', tests.k('user-a') || left(s::text, 0), tests.k('client-7'))),
  30, 'thirty uploads an hour per member');
select is((select count(*)::int from generate_series(1, 70) s
           where public.allow_portal_action('upload', tests.k('uploader-' || s), tests.k('client-8'))),
  60, 'sixty uploads an hour per client');
select is((select count(*)::int from generate_series(1, 61) s
           where public.allow_portal_action('save', tests.k('user-a') || left(s::text, 0), tests.k('client-9'))),
  60, 'sixty saves an hour per member');
select is((select count(*)::int from generate_series(1, 130) s
           where public.allow_portal_action('save', tests.k('saver-' || s), tests.k('client-10'))),
  120, 'a hundred and twenty saves an hour per client');

reset role;
select ok((select bool_and(case when bucket like 'check_code:%' then extract(epoch from window_start)::bigint % 900 = 0
                                else extract(epoch from window_start)::bigint % 3600 = 0 end)
           from private.rate_limit_windows where bucket not like 'verify:%'),
  'code checks count in 15-minute windows, everything else in hours');
select ok((select bool_and(bucket ~ '^(send_code|check_code|upload|save):(subject|client|pair):[0-9a-f]{64}$')
           from private.rate_limit_windows where bucket not like 'verify:%'),
  'every counter is named by action, kind and hash, with no number or address in it');

-- Counters older than a day are swept when a new window opens.
insert into private.rate_limit_windows (bucket, window_start, hits)
values ('save:client:' || tests.k('old'), now() - interval '2 days', 1);
select tests.as_service_role();
select public.allow_portal_action('save', tests.k('fresh-user'), tests.k('fresh-client'));
reset role;
select is((select count(*)::int from private.rate_limit_windows where bucket = 'save:client:' || tests.k('old')),
  0, 'old counters are swept');

select * from finish();
rollback;
