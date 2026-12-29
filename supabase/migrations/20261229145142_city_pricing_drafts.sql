create table if not exists public.city_pricing_drafts (
  city_id uuid primary key references public.cities(id) on delete cascade,
  catalog jsonb not null,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint city_pricing_shape check ((
    octet_length(catalog::text) <= 262144
    and jsonb_typeof(catalog->'title') = 'string'
    and jsonb_array_length(catalog->'plans') = 4
    and jsonb_array_length(catalog->'benefits') <= 100
    and jsonb_array_length(catalog->'services') <= 100
  ) is true)
);

alter table public.city_pricing_drafts enable row level security;
revoke all on public.city_pricing_drafts from public, anon, authenticated;
grant select, insert (city_id, catalog), update (catalog)
  on public.city_pricing_drafts to authenticated;

drop policy if exists city_pricing_admin on public.city_pricing_drafts;
create policy city_pricing_admin on public.city_pricing_drafts
  for all to authenticated
  using (
    (select auth.uid()) is not null
    and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
    and public.is_city_admin(city_id, (select auth.uid()))
  );

create or replace function public.bump_city_pricing_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.bump_city_pricing_revision() from public, anon, authenticated;

drop trigger if exists city_pricing_revision on public.city_pricing_drafts;
create trigger city_pricing_revision before update on public.city_pricing_drafts
  for each row execute function public.bump_city_pricing_revision();
