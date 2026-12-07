-- Atomic OTP attempt counter.
--
-- Why: the signup and password-reset flows kept `attempts` inside
-- `auth.users.app_metadata` (and `otp_codes.attempts`) and updated it
-- read-modify-write. Concurrent requests all read the same stale value and each
-- rewrote it to the same number, so the 5-attempt lockout guarding a 6-digit
-- code did not bound the number of guesses: a batch of thousands of parallel
-- guesses cost one increment. That is account takeover for any known email.
--
-- `insert … on conflict do update … returning` is a single statement, atomic
-- under Postgres row locking, so N concurrent callers observe N distinct values.

create table if not exists public.otp_attempts (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  purpose    text        not null check (purpose in ('signup', 'password_reset')),
  attempts   integer     not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, purpose)
);

comment on table public.otp_attempts is
  'Atomic per-user, per-purpose OTP guess counter. Written only by SECURITY DEFINER functions; no direct client access.';

-- RLS on with NO policies: anon/authenticated cannot read or write this table
-- at all. Access is exclusively through the definer functions below.
alter table public.otp_attempts enable row level security;

revoke all on table public.otp_attempts from public, anon, authenticated;

create or replace function public.consume_otp_attempt(
  p_user_id uuid,
  p_purpose text
)
returns integer
language sql
security definer
set search_path to 'public'
as $function$
  insert into public.otp_attempts (user_id, purpose, attempts, updated_at)
  values (p_user_id, p_purpose, 1, now())
  on conflict (user_id, purpose)
  do update set attempts = public.otp_attempts.attempts + 1, updated_at = now()
  returning attempts;
$function$;

create or replace function public.reset_otp_attempts(
  p_user_id uuid,
  p_purpose text
)
returns void
language sql
security definer
set search_path to 'public'
as $function$
  delete from public.otp_attempts where user_id = p_user_id and purpose = p_purpose;
$function$;

revoke all on function public.consume_otp_attempt(uuid, text) from public, anon, authenticated;
revoke all on function public.reset_otp_attempts(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_otp_attempt(uuid, text) to service_role;
grant execute on function public.reset_otp_attempts(uuid, text) to service_role;
