-- The viewer is bound to the verified account, independent of mutable profile fields.
create or replace function public.can_view_music_archive()
returns boolean language sql stable security invoker set search_path = ''
as $$
  select coalesce(auth.uid() = '4167bd5e-5733-45c3-9b30-3540b9724019'::uuid, false)
    and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'
$$;
revoke execute on function public.can_view_music_archive() from public;
grant execute on function public.can_view_music_archive() to anon, authenticated;

do $$
declare target text;
begin
  foreach target in array array[
    'music_albums', 'music_album_clubs', 'music_album_reactions',
    'music_artists', 'music_labels', 'music_tracks', 'music_track_credits',
    'music_articles', 'music_article_artists', 'music_article_labels',
    'music_media', 'music_media_albums', 'music_media_artists', 'music_media_clubs'
  ] loop
    execute format('alter policy music_registered_read on public.%I
      using ((select public.can_view_music_archive()))', target);
  end loop;

  alter policy music_registered_read on public.clubs using (
    category is distinct from 'MUSICA' or (select public.can_view_music_archive())
  );

  foreach target in array array[
    'club_posts', 'club_members', 'club_links', 'club_albums',
    'club_events', 'club_promotions', 'club_badges'
  ] loop
    execute format('alter policy music_registered_read on public.%I using (
      (select public.can_view_music_archive())
      or exists (select 1 from public.clubs c where c.id = %I.club_id)
    )', target, target);
  end loop;
end $$;
