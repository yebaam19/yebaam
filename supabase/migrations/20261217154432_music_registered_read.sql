-- Keep existing visibility checks and require a registered viewer as well.
-- music_genres is the shared taxonomy used by the public genre cache.
do $$
declare
  target text;
  registered constant text := $predicate$
    (select auth.uid()) is not null
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  $predicate$;
begin
  foreach target in array array[
    'music_albums', 'music_album_clubs', 'music_album_reactions',
    'music_artists', 'music_labels', 'music_tracks', 'music_track_credits',
    'music_articles', 'music_article_artists', 'music_article_labels',
    'music_media', 'music_media_albums', 'music_media_artists', 'music_media_clubs'
  ] loop
    execute format('drop policy if exists music_registered_read on public.%I', target);
    execute format(
      'create policy music_registered_read on public.%I as restrictive
       for select to anon, authenticated using (%s)', target, registered
    );
  end loop;

  drop policy if exists music_registered_read on public.clubs;
  execute format(
    'create policy music_registered_read on public.clubs as restrictive
     for select to anon, authenticated using (category is distinct from ''MUSICA'' or (%s))',
    registered
  );

  -- Some child policies use security-definer functions that bypass clubs RLS.
  foreach target in array array[
    'club_posts', 'club_members', 'club_links', 'club_albums',
    'club_events', 'club_promotions', 'club_badges'
  ] loop
    execute format('drop policy if exists music_registered_read on public.%I', target);
    execute format(
      'create policy music_registered_read on public.%I as restrictive
       for select to anon, authenticated using (
         (%s) or exists (select 1 from public.clubs c where c.id = %I.club_id)
       )', target, registered, target
    );
  end loop;
end $$;
