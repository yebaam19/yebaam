-- OTP codes for custom email verification flow (Resend-sent emails).
-- Rows are server-only; RLS blocks all client access.
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  code_hash text not null,
  purpose text not null default 'signup' check (purpose in ('signup', 'resend')),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  attempts smallint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists otp_codes_email_idx on public.otp_codes (email);
create index if not exists otp_codes_user_id_idx on public.otp_codes (user_id);
create index if not exists otp_codes_expires_at_idx on public.otp_codes (expires_at);

alter table public.otp_codes enable row level security;

-- No policies: only the service role (bypasses RLS) should read/write this table.
-- Anon and authenticated users must never touch OTP rows directly.
revoke all on public.otp_codes from anon, authenticated;
