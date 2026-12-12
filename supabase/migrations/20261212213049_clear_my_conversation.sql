-- A private per-member cutoff preserves the shared thread and its moderation history.
create table if not exists public.conversation_clears (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  cleared_at timestamptz not null,
  hidden boolean not null default true,
  primary key (conversation_id, user_id)
);
alter table public.conversation_clears enable row level security;
revoke all on public.conversation_clears from public, anon, authenticated;
grant select on public.conversation_clears to authenticated;

drop policy if exists own_clears on public.conversation_clears;
create policy own_clears on public.conversation_clears for select to authenticated
  using (user_id = (select auth.uid()));

-- AND with the existing participant policy, including nested previews and realtime.
drop policy if exists after_personal_clear on public.messages;
create policy after_personal_clear on public.messages as restrictive for select to authenticated
  using (not exists (
    select 1 from public.conversation_clears c
    where c.conversation_id = messages.conversation_id
      and c.user_id = (select auth.uid()) and c.cleared_at >= messages.created_at
  ));

create schema if not exists chat_private;
revoke all on schema chat_private from public, anon;
grant usage on schema chat_private to authenticated;

create or replace function chat_private.clear_my_conversation(target_id uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  cutoff timestamptz;
begin
  if viewer is null or not exists (
    select 1 from public.conversation_participants
    where conversation_id = target_id and user_id = viewer
  ) then
    return null;
  end if;

  -- Message inserts also lock this row when updating the inbox timestamp.
  perform 1 from public.conversations where id = target_id for update;
  insert into public.conversation_clears as c (conversation_id, user_id, cleared_at)
  values (target_id, viewer, clock_timestamp())
  on conflict (conversation_id, user_id) do update
    set cleared_at = case when c.hidden then c.cleared_at else excluded.cleared_at end,
        hidden = true
  returning cleared_at into cutoff;
  return cutoff;
end
$$;

create or replace function public.clear_my_conversation(target_id uuid)
returns timestamptz language sql security invoker set search_path = '' as $$
  select chat_private.clear_my_conversation(target_id)
$$;

revoke all on function chat_private.clear_my_conversation(uuid) from public, anon;
revoke all on function public.clear_my_conversation(uuid) from public, anon;
grant execute on function chat_private.clear_my_conversation(uuid) to authenticated;
grant execute on function public.clear_my_conversation(uuid) to authenticated;

-- Wake only the inboxes that stopped subscribing to this thread. Never reset the cutoff.
create or replace function chat_private.reopen_cleared_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.conversation_clears set hidden = false
  where conversation_id = new.conversation_id and hidden and cleared_at < new.created_at;
  return new;
end
$$;
revoke all on function chat_private.reopen_cleared_conversation() from public, anon, authenticated;
drop trigger if exists trg_reopen_cleared_conversation on public.messages;
create trigger trg_reopen_cleared_conversation after insert on public.messages
  for each row execute function chat_private.reopen_cleared_conversation();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
    and schemaname = 'public' and tablename = 'conversation_clears') then
    alter publication supabase_realtime add table public.conversation_clears;
  end if;
end
$$;
