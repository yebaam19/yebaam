-- The author cursor index is already present. Only index eligible wall rows.
set local lock_timeout = '2s';

create index if not exists idx_posts_timeline_business_cursor
  on public.posts (business_id, created_at desc, id desc)
  where business_id is not null and blog_id is null and page_id is null;

create index if not exists idx_posts_suggestions_cursor
  on public.posts (created_at desc, id desc)
  where privacy = 'public' and blog_id is null and business_id is null and page_id is null;

-- Keep the existing definer boundary for the non-exposed comidas schema.
-- Only IDs and timestamps enter the merge, so media and content are read once per page.
create or replace function public.get_timeline_posts_page(
  p_limit integer default 20,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid, author_id uuid, content text, background_color text,
  media_files jsonb, reactions_count jsonb, comments_count integer,
  privacy text, is_reel boolean, aspect_ratio text, created_at timestamptz,
  updated_at timestamptz, blog_id uuid, business_id uuid,
  business_name text, business_slug text, business_cf_image_id text
)
language sql stable security definer set search_path = ''
as $function$
  with viewer as materialized (
    select auth.uid() as uid, least(greatest(coalesce(p_limit, 20), 1), 101) as page_size
  ),
  authors as (
    select uid from viewer where uid is not null
    union
    select f.recipient_id from public.friendships f, viewer v
    where f.requester_id = v.uid and f.status = 'accepted'
    union
    select f.requester_id from public.friendships f, viewer v
    where f.recipient_id = v.uid and f.status = 'accepted'
  ),
  personal as (
    select item.id, item.created_at
    from authors a
    cross join lateral (
      with eligible as not materialized (
        select p.id, p.created_at
        from public.posts p
        where p.author_id = a.uid
          and p.blog_id is null and p.business_id is null and p.page_id is null
          and (a.uid = (select uid from viewer) or p.privacy in ('public', 'friends'))
      )
      -- Separate the first page so a generic plan can seek directly to the cursor.
      (select * from eligible
       where p_before_created_at is null and p_before_id is null
       order by created_at desc, id desc limit (select page_size from viewer))
      union all
      (select * from eligible
       where p_before_created_at is not null and (created_at, id) < (p_before_created_at, p_before_id)
       order by created_at desc, id desc limit (select page_size from viewer))
    ) item
  ),
  business as (
    select item.id, item.created_at
    from comidas.businesses b
    cross join lateral (
      select p.id, p.created_at
      from public.posts p
      where p.business_id = b.id and p.blog_id is null and p.page_id is null
        and (p.privacy = 'public' or p.author_id = (select uid from viewer)
          or (p.privacy = 'friends' and public.are_friends(p.author_id, (select uid from viewer))))
      order by p.created_at desc, p.id desc
      limit 3
    ) item
    where b.is_active and b.deleted_at is null
      and b.id in (
        select f.business_id from comidas.business_follows f
        where f.user_id = (select uid from viewer)
      )
      -- The three-post cap applies across the whole timeline, before the cursor.
      and ((p_before_created_at is null and p_before_id is null)
        or (item.created_at, item.id) < (p_before_created_at, p_before_id))
  ),
  page as materialized (
    select * from personal
    union all
    select * from business
    order by created_at desc, id desc
    limit (select page_size from viewer)
  )
  select p.id, p.author_id, p.content, p.background_color, p.media_files,
    p.reactions_count, p.comments_count, p.privacy, p.is_reel, p.aspect_ratio,
    p.created_at, p.updated_at, p.blog_id, p.business_id,
    b.name as business_name, b.slug as business_slug, b.profile_cf_image_id as business_cf_image_id
  from page
  join public.posts p on p.id = page.id
  left join comidas.businesses b on b.id = p.business_id
  cross join viewer v
  where v.uid is not null and (
    p.privacy = 'public' or p.author_id = v.uid
    or (p.privacy = 'friends' and public.are_friends(p.author_id, v.uid))
  )
  order by page.created_at desc, page.id desc;
$function$;

revoke all on function public.get_timeline_posts_page(integer, timestamptz, uuid) from public, anon;
grant execute on function public.get_timeline_posts_page(integer, timestamptz, uuid) to authenticated;

-- Membership and post visibility use the same caller's RLS as the original reads.
create or replace function public.get_suggested_posts(p_limit integer, p_offset integer)
returns setof public.posts
language sql stable security invoker set search_path = ''
as $function$
  -- Scalar lookups let the planner seek newest-first even with a skewed author distribution.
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
$function$;

revoke all on function public.get_suggested_posts(integer, integer) from public, anon;
grant execute on function public.get_suggested_posts(integer, integer) to authenticated;
notify pgrst, 'reload schema';
