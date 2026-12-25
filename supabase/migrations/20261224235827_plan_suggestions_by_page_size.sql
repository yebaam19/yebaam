-- The page size and offset must be visible at planning time. A generic plan
-- can sort the entire public feed for a ten-row request on a small instance.
set local lock_timeout = '2s';

create or replace function public.get_suggested_posts(p_limit integer, p_offset integer)
returns setof public.posts
language plpgsql stable security invoker
set search_path = ''
set plan_cache_mode = force_custom_plan
as $function$
begin
  return query
  with viewer as materialized (select auth.uid() as uid)
  select p.*
  from public.posts p
  where (select uid from viewer) is not null and p.author_id <> (select uid from viewer)
    and p.privacy = 'public' and p.blog_id is null and p.business_id is null and p.page_id is null
    and not exists (
      select 1 from public.friendships f
      where f.status = 'accepted' and f.requester_id = (select uid from viewer) and f.recipient_id = p.author_id
    )
    and not exists (
      select 1 from public.friendships f
      where f.status = 'accepted' and f.recipient_id = (select uid from viewer) and f.requester_id = p.author_id
    )
    and not exists (
      select 1 from public.club_members mine
      join public.club_members theirs on theirs.club_id = mine.club_id
      where mine.user_id = (select uid from viewer) and theirs.user_id = p.author_id
    )
  order by p.created_at desc, p.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset least(greatest(coalesce(p_offset, 0), 0), 9900);
end;
$function$;

revoke all on function public.get_suggested_posts(integer, integer) from public, anon;
grant execute on function public.get_suggested_posts(integer, integer) to authenticated;
notify pgrst, 'reload schema';
