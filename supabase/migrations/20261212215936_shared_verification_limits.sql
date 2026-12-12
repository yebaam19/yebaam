create schema if not exists auth_internal;
revoke all on schema auth_internal from public, anon, authenticated;
grant usage on schema auth_internal to service_role;

create table if not exists auth_internal.verification_limits (
  bucket text primary key check (bucket ~ '^[a-f0-9]{64}$'),
  attempts smallint not null check (attempts between 1 and 20),
  expires_at timestamptz not null
);
alter table auth_internal.verification_limits enable row level security;
revoke all on auth_internal.verification_limits from public, anon, authenticated;
grant select, insert, update on auth_internal.verification_limits to service_role;
create index if not exists verification_limits_expiry_idx
  on auth_internal.verification_limits (expires_at);

create or replace function public.consume_verification_limit(p_email_hash text, p_ip_hash text)
returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  key_hash text;
  checked_at timestamptz := statement_timestamp();
begin
  if p_email_hash is null then return false; end if;
  -- Check IP first so a throttled client cannot allocate new email buckets.
  foreach key_hash in array array[p_ip_hash, p_email_hash] loop
    continue when key_hash is null;
    insert into auth_internal.verification_limits as current_limit (bucket, attempts, expires_at)
      values (key_hash, 1, checked_at + interval '15 minutes')
    on conflict (bucket) do update set
      attempts = case when current_limit.expires_at <= checked_at then 1 else current_limit.attempts + 1 end,
      expires_at = case when current_limit.expires_at <= checked_at then excluded.expires_at else current_limit.expires_at end
    where current_limit.expires_at <= checked_at or current_limit.attempts < 20;
    if not found then return false; end if;
  end loop;
  return true;
end;
$$;

revoke all on function public.consume_verification_limit(text, text) from public, anon, authenticated;
grant execute on function public.consume_verification_limit(text, text) to service_role;

select cron.schedule(
  'cleanup-verification-limits', '17 * * * *',
  'delete from auth_internal.verification_limits where expires_at <= now()'
);
