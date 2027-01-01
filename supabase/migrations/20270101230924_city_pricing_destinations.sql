create or replace function public.publish_city_pricing(p_city uuid, p_revision integer, p_publish boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  draft jsonb;
  visible_services jsonb;
  plans jsonb;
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

  select jsonb_agg(case item->>'frequency'
    when 'monthly' then (item - 'annualUrl' - 'annualBadge') || '{"annual":""}'::jsonb
    when 'annual' then (item - 'monthlyUrl') || '{"monthly":""}'::jsonb
    else item end order by pos) into plans
    from jsonb_array_elements(draft->'plans') with ordinality as p(item,pos);

  select coalesce(jsonb_agg(case
    when item->>'id' = 'education' and trim(item->>'institution') <> '' then item
    else item - 'institutionUrl' end order by pos), '[]'::jsonb) into visible_services
    from jsonb_array_elements(draft->'services') with ordinality as s(item,pos)
    where item->'visible' = 'true'::jsonb;

  insert into public.city_pricing_publications(city_id, revision, catalog)
    values (p_city, p_revision, jsonb_build_object(
      'title', draft->'title', 'plans', plans,
      'benefits', draft->'benefits', 'services', visible_services))
    on conflict(city_id) do update set revision=excluded.revision, catalog=excluded.catalog, published_at=now();
  return true;
end;
$$;
revoke all on function public.publish_city_pricing(uuid,integer,boolean) from public, anon, authenticated;
grant execute on function public.publish_city_pricing(uuid,integer,boolean) to authenticated;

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
    if coalesce(item->>'frequency', 'both') not in ('both', p_kind)
      or coalesce(item->>(p_kind || 'Url'), '') <> '' then return 'expired'; end if;
    cost := (item->>p_kind) || ' ' || (item->>'currency');
  elsif p_kind in ('service','institution') then
    select s into item from jsonb_array_elements(doc->'services') s
      where s->>'id'=p_offer and s->'visible'='true'::jsonb;
    if p_kind='institution' and (p_offer <> 'education' or coalesce(trim(item->>'institution'),'')='')
      then return 'expired'; end if;
    if coalesce(item->>(case when p_kind = 'institution' then 'institutionUrl' else 'url' end), '') <> ''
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
