-- The actor keys reference auth.users, so PostgREST cannot infer these joins.
-- Keep profile visibility under the caller's RLS, including on mutation returns.
create or replace function public.comment_author_profile(public.comments)
returns setof public.profiles rows 1
language sql stable security invoker set search_path = ''
as $$ select p.* from public.profiles p where p.id = ($1).author_id $$;

create or replace function public.notification_actor_profile(public.notifications)
returns setof public.profiles rows 1
language sql stable security invoker set search_path = ''
as $$ select p.* from public.profiles p where p.id = ($1).actor_id $$;

create or replace function public.reaction_user_profile(public.reactions)
returns setof public.profiles rows 1
language sql stable security invoker set search_path = ''
as $$ select p.* from public.profiles p where p.id = ($1).user_id $$;

revoke all on function public.comment_author_profile(public.comments),
  public.notification_actor_profile(public.notifications),
  public.reaction_user_profile(public.reactions) from public, anon;
grant execute on function public.comment_author_profile(public.comments),
  public.reaction_user_profile(public.reactions) to anon, authenticated;
grant execute on function public.notification_actor_profile(public.notifications) to authenticated;

-- Each target has its own partial unique index. A regular PostgREST upsert
-- cannot supply the predicate needed to infer those conflict targets.
create or replace function public.save_social_reaction(
  p_type text, p_post_id uuid, p_comment_id uuid
) returns setof public.reactions
language plpgsql security invoker set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null then
    raise insufficient_privilege;
  end if;
  if num_nonnulls(p_post_id, p_comment_id) <> 1 then
    raise exception 'Expected one reaction target' using errcode = '22023';
  end if;

  if p_post_id is not null then
    if not exists (select 1 from public.posts where id = p_post_id) then
      raise insufficient_privilege;
    end if;
    return query
      insert into public.reactions (user_id, post_id, type) values (viewer, p_post_id, p_type)
      on conflict (user_id, post_id) where post_id is not null
      do update set type = excluded.type returning *;
  else
    if not exists (select 1 from public.comments where id = p_comment_id) then
      raise insufficient_privilege;
    end if;
    return query
      insert into public.reactions (user_id, comment_id, type) values (viewer, p_comment_id, p_type)
      on conflict (user_id, comment_id) where comment_id is not null
      do update set type = excluded.type returning *;
  end if;
end;
$$;

revoke all on function public.save_social_reaction(text, uuid, uuid) from public, anon;
grant execute on function public.save_social_reaction(text, uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
