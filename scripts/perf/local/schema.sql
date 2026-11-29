-- Disposable integration fixture. Only the tables accessed by the identity and chat probes.
create table public.conversations (
  id uuid primary key,
  club_id uuid,
  updated_at timestamptz default now()
);
create table public.conversation_participants (
  conversation_id uuid references public.conversations(id),
  user_id uuid references auth.users(id),
  primary key (conversation_id, user_id)
);
create index on public.conversation_participants(user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id),
  sender_id uuid not null references auth.users(id),
  content text,
  media jsonb,
  status text,
  reply_to_id uuid,
  is_deleted boolean default false,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz default now()
);
create index on public.messages(conversation_id, created_at desc);

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

create policy my_participation on public.conversation_participants for select to authenticated
  using (user_id = (select auth.uid()));
create policy my_rooms on public.conversations for select to authenticated
  using (exists (select from public.conversation_participants p where p.conversation_id = conversations.id));
create policy my_messages on public.messages for select to authenticated
  using (exists (select from public.conversation_participants p where p.conversation_id = messages.conversation_id));
create policy send on public.messages for insert to authenticated with check (
  sender_id = (select auth.uid())
  and exists (select from public.conversation_participants p where p.conversation_id = messages.conversation_id)
);

create function public.bump() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set updated_at = new.created_at where id = new.conversation_id;
  return new;
end
$$;
create trigger bump after insert on public.messages for each row execute function public.bump();

grant select on public.conversations, public.conversation_participants, public.messages to authenticated;
grant insert on public.messages to authenticated;
alter publication supabase_realtime add table public.messages, public.conversation_participants;
notify pgrst, 'reload schema';
