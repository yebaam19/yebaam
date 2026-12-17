-- Apply after the web release that reads owner-only fields via my_private_profile().
revoke select on public.profiles from authenticated;
grant select (
  id, username, first_name, middle_name, last_name, second_last_name, display_name,
  bio, website, tagline, gender, pronouns, country, state, city, hometown, avatar_url,
  cover_photo_url, relationship_status, languages, interests, profile_visibility,
  who_can_post, friends_count, followers_count, posts_count, videos_count, photos_count,
  work_experience, education, profile_completed, is_verified, is_celebrity,
  last_active_at, created_at, updated_at, foro_signature, avatar_cloudflare_id,
  cover_cloudflare_id, birth_place, residence_country, residence_state, residence_city,
  study_place, work_place, verified_at, verification_status, pioneer_number,
  unique_id_code, cover_offset_x, cover_offset_y, cover_zoom, favorite_movies,
  favorite_books, favorite_games, favorite_tv_shows, favorite_music, instagram_url,
  twitter_url, linkedin_url, github_url, facebook_url, occupation, work_position,
  work_verified, work_verified_at
) on public.profiles to authenticated;
