create or replace function public.can_view_music_archive()
returns boolean language sql stable security invoker set search_path = ''
as $$
  select auth.uid() is not null
    and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'
$$;
