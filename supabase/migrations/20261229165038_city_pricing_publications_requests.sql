create table if not exists public.city_pricing_publications (
  city_id uuid primary key references public.cities(id) on delete cascade,
  revision integer not null,
  catalog jsonb not null,
  published_at timestamptz not null default now()
);
alter table public.city_pricing_publications enable row level security;
revoke all on public.city_pricing_publications from public, anon, authenticated;
grant select on public.city_pricing_publications to anon, authenticated;
drop policy if exists published_prices on public.city_pricing_publications;
create policy published_prices on public.city_pricing_publications for select to anon, authenticated using (true);

create or replace function public.publish_city_pricing(p_city uuid, p_revision integer, p_publish boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  draft jsonb;
  visible_services jsonb;
begin
  if auth.uid() is null or auth.jwt()->>'is_anonymous' = 'true'
    or not public.is_city_admin(p_city, auth.uid()) then raise insufficient_privilege; end if;
  select catalog into draft from public.city_pricing_drafts
    where city_id = p_city and revision = p_revision for update;
  if not found or p_publish is null then return false; end if;

  if not p_publish then
    delete from public.city_pricing_publications where city_id = p_city;
    return true;
  end if;

  select coalesce(jsonb_agg(item order by pos), '[]'::jsonb) into visible_services
    from jsonb_array_elements(draft->'services') with ordinality as s(item,pos)
    where item->'visible' = 'true'::jsonb;

  insert into public.city_pricing_publications(city_id, revision, catalog)
    values (p_city, p_revision, jsonb_build_object(
      'title', draft->'title', 'plans', draft->'plans',
      'benefits', draft->'benefits', 'services', visible_services))
    on conflict(city_id) do update set revision=excluded.revision, catalog=excluded.catalog, published_at=now();
  return true;
end;
$$;
revoke all on function public.publish_city_pricing(uuid,integer,boolean) from public, anon, authenticated;
grant execute on function public.publish_city_pricing(uuid,integer,boolean) to authenticated;

create table if not exists public.city_pricing_requests (
  id uuid primary key,
  city_id uuid not null references public.cities(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  revision integer not null,
  offer text not null,
  kind text not null check (kind in ('monthly','annual','service','institution')),
  name text not null,
  price text not null,
  email text not null check (length(email) between 5 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  institution text,
  certificates integer,
  message text not null check (length(trim(message)) between 1 and 2000),
  status text not null default 'new' check (status in ('new','read','resolved')),
  created_at timestamptz not null default now(),
  check (case when kind = 'institution' then
    coalesce(length(trim(institution)) between 2 and 150 and certificates between 1 and 10000000, false)
    else institution is null and certificates is null end)
);
create index if not exists pricing_inbox on public.city_pricing_requests(city_id, created_at desc, id desc);
create index if not exists pricing_history on public.city_pricing_requests(sender_id, city_id, created_at desc);
create unique index if not exists pricing_active_request
  on public.city_pricing_requests(sender_id,city_id,kind,offer) where status <> 'resolved';
alter table public.city_pricing_requests enable row level security;
revoke all on public.city_pricing_requests from public, anon, authenticated;
grant select, update(status) on public.city_pricing_requests to authenticated;
drop policy if exists request_read on public.city_pricing_requests;
create policy request_read on public.city_pricing_requests for select to authenticated using (
  (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and (sender_id = (select auth.uid()) or public.is_city_admin(city_id, (select auth.uid())))
);
drop policy if exists request_management on public.city_pricing_requests;
create policy request_management on public.city_pricing_requests for update to authenticated using (
  (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and public.is_city_admin(city_id, (select auth.uid()))
);

create or replace function public.request_city_pricing(
  p_id uuid, p_city uuid, p_revision integer, p_kind text, p_offer text,
  p_email text, p_message text, p_institution text, p_certificates integer
) returns text language plpgsql security definer set search_path = '' as $$
declare
  doc jsonb;
  item jsonb;
  cost text;
begin
  if auth.uid() is null or auth.jwt()->>'is_anonymous' = 'true' then raise insufficient_privilege; end if;
  select catalog into doc from public.city_pricing_publications
    where city_id=p_city and revision=p_revision for share;
  if not found then return 'expired'; end if;

  if p_kind in ('monthly','annual') and p_offer ~ '^[0-3]$' then
    item := doc->'plans'->(p_offer::integer);
    cost := (item->>p_kind) || ' ' || (item->>'currency');
  elsif p_kind in ('service','institution') then
    select s into item from jsonb_array_elements(doc->'services') s
      where s->>'id'=p_offer and s->'visible'='true'::jsonb;
    if p_kind='institution' and (p_offer <> 'education' or coalesce(trim(item->>'institution'),'')='')
      then return 'expired'; end if;
    cost := item->>'price';
  end if;
  if item is null then return 'expired'; end if;

  insert into public.city_pricing_requests(id,city_id,sender_id,revision,kind,offer,name,price,email,message,institution,certificates)
    values(p_id,p_city,auth.uid(),p_revision,p_kind,p_offer,item->>'name',cost,trim(p_email),trim(p_message),p_institution,p_certificates)
    on conflict do nothing;
  if found then return 'sent'; end if;
  if exists(select from public.city_pricing_requests where id=p_id and sender_id=auth.uid()
    and city_id=p_city and kind=p_kind and offer=p_offer and revision=p_revision
    and email=trim(p_email) and message=trim(p_message)
    and institution is not distinct from p_institution and certificates is not distinct from p_certificates)
    then return 'sent'; end if;
  return 'duplicate';
end;
$$;
revoke all on function public.request_city_pricing(uuid,uuid,integer,text,text,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.request_city_pricing(uuid,uuid,integer,text,text,text,text,text,integer) to authenticated;
