-- Anonymous readers need public author cards, not full verification records.
revoke select on public.profiles from anon;
grant select (
  id, username, first_name, last_name, display_name, avatar_url, cover_photo_url,
  avatar_cloudflare_id, cover_cloudflare_id, bio, created_at, foro_signature,
  is_verified, is_celebrity, pioneer_number, unique_id_code
) on public.profiles to anon;

create or replace function public.my_private_profile()
returns setof public.profiles language sql stable security definer set search_path = ''
as $$
  select p.* from public.profiles p where p.id = (select auth.uid())
    and coalesce((select auth.jwt()->>'is_anonymous'), 'false') = 'false'
$$;
revoke execute on function public.my_private_profile() from public, anon;
grant execute on function public.my_private_profile() to authenticated;

create or replace function public.friend_suggestions(for_user uuid, max_results integer default 10)
returns table(id uuid, username text, first_name text, last_name text, avatar_url text, mutual_friends integer)
language sql stable security definer set search_path = ''
as $$
  with my_friends as (
    select case when requester_id = for_user then recipient_id else requester_id end fid
    from public.friendships
    where for_user = (select auth.uid())
      and coalesce((select auth.jwt()->>'is_anonymous'), 'false') = 'false'
      and status = 'accepted' and for_user in (requester_id, recipient_id)
  ), candidates as (
    select case when f.requester_id = m.fid then f.recipient_id else f.requester_id end candidate,
      count(distinct m.fid)::integer mutual
    from my_friends m join public.friendships f on m.fid in (f.requester_id, f.recipient_id)
    where f.status = 'accepted' group by 1
  )
  select p.id, p.username, p.first_name, p.last_name, p.avatar_url, c.mutual
  from candidates c join public.profiles p on p.id = c.candidate
  where p.profile_visibility = 'public' and p.id <> for_user
    and not exists (
      select 1 from public.friendships f
      where (f.requester_id = for_user and f.recipient_id = p.id)
         or (f.recipient_id = for_user and f.requester_id = p.id)
    )
  order by c.mutual desc, p.id limit least(50, greatest(0, coalesce(max_results, 10)))
$$;
revoke execute on function public.friend_suggestions(uuid,integer) from public, anon;
grant execute on function public.friend_suggestions(uuid,integer) to authenticated;

-- The pages policy already reads team membership. Check the reverse direction
-- outside RLS to avoid recursive policies. Only the caller's access is returned.
create or replace function public.can_read_page_team(target uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pages p where p.id = target
    and (p.privacy = 'public' or p.owner_id = (select auth.uid()) or exists (
      select 1 from public.page_team_members t where t.page_id = p.id and t.user_id = (select auth.uid())
    ))
  )
$$;
revoke execute on function public.can_read_page_team(uuid) from public;
grant execute on function public.can_read_page_team(uuid) to anon, authenticated;
drop policy if exists team_page_visibility on public.page_team_members;
create policy team_page_visibility on public.page_team_members as restrictive
  for select to anon, authenticated using (public.can_read_page_team(page_id));

do $$
declare target text;
begin
  foreach target in array array[
    'page_articles','page_artists','page_askme_questions','page_auditions',
    'page_badge_grants','page_events','page_reviews','page_video_embeds'
  ] loop
    execute format('drop policy if exists visible_parent on public.%I', target);
    execute format('create policy visible_parent on public.%I as restrictive for select
      to anon, authenticated using (exists (select 1 from public.pages p where p.id = %I.page_id))',
      target, target);
  end loop;

  foreach target in array array[
    'city_followers','blog_reactions','page_reactions','page_event_rsvps','page_review_helpful'
  ] loop
    execute format('drop policy if exists personal_activity on public.%I', target);
    execute format('create policy personal_activity on public.%I as restrictive for select
      to anon, authenticated using (user_id = (select auth.uid()))', target);
  end loop;
end $$;

drop policy if exists visible_post_page on public.posts;
create policy visible_post_page on public.posts as restrictive for select to anon, authenticated
  using (page_id is null or exists (select 1 from public.pages p where p.id = posts.page_id));

drop policy if exists visible_reaction_target on public.reactions;
create policy visible_reaction_target on public.reactions as restrictive for select to anon, authenticated
  using (
    (post_id is not null or comment_id is not null)
    and (post_id is null or exists (select 1 from public.posts p where p.id = reactions.post_id))
    and (comment_id is null or exists (select 1 from public.comments c where c.id = reactions.comment_id))
  );

drop policy if exists blog_roster on public.blog_follows;
create policy blog_roster on public.blog_follows as restrictive for select to anon, authenticated
  using (user_id = (select auth.uid()) or exists (
    select 1 from public.blogs b where b.id = blog_follows.blog_id and b.owner_id = (select auth.uid())
  ));

drop policy if exists page_roster on public.page_followers;
create policy page_roster on public.page_followers as restrictive for select to anon, authenticated
  using (user_id = (select auth.uid()) or exists (
    select 1 from public.pages p where p.id = page_followers.page_id and p.owner_id = (select auth.uid())
  ) or exists (
    select 1 from public.page_team_members t where t.page_id = page_followers.page_id
      and t.user_id = (select auth.uid())
  ));

create or replace function public.adjust_page_followers()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.pages set follower_count = coalesce(follower_count, 0) + 1 where id = new.page_id;
  else
    update public.pages set follower_count = greatest(0, follower_count - 1) where id = old.page_id;
  end if;
  return null;
end $$;
revoke execute on function public.adjust_page_followers() from public, anon, authenticated;
drop trigger if exists page_follower_counter on public.page_followers;
create trigger page_follower_counter after insert or delete on public.page_followers
  for each row execute function public.adjust_page_followers();
update public.pages p set follower_count = (select count(*) from public.page_followers f where f.page_id = p.id)
where follower_count is distinct from (select count(*) from public.page_followers f where f.page_id = p.id);

create or replace function public.page_event_attendance(target uuid)
returns table(event_id uuid, going_count bigint, viewer_status text)
language sql stable security definer set search_path = ''
as $$
  select e.id, count(*) filter (where r.status = 'going'),
    max(r.status::text) filter (where r.user_id = (select auth.uid()))
  from public.page_events e left join public.page_event_rsvps r on r.event_id = e.id
  where e.page_id = target and public.can_read_page_team(target)
  group by e.id
$$;
revoke execute on function public.page_event_attendance(uuid) from public;
grant execute on function public.page_event_attendance(uuid) to anon, authenticated;
