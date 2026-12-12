import { supabase } from '@/utils/supabase/client';
import type { ProfileBadge } from '@/features/badges/types/badges.types';
import { mapBadge } from './profile.mappers';
import type { UserBadgeJoinedRow } from './profile.types';

const BADGE_FIELDS = `
  id, awarded_at, reason, acceptance_status, is_hidden,
  badge:badges!user_badges_badge_id_fkey(
    id, slug, name, description, icon_cf_image_id, category, slot, tier,
    is_system, visibility, deleted_at
  )`;

export const PROFILE_FIELDS = `
  id, username, first_name, middle_name, last_name, second_last_name, display_name,
  avatar_url, cover_photo_url, cover_offset_x, cover_offset_y, cover_zoom, bio,
  verification_status, is_verified, pioneer_number, unique_id_code, residence_country,
  residence_state, residence_city, country, state, city, birth_place, hometown,
  birth_date, gender, relationship_status, phone_number, website, facebook_url,
  instagram_url, twitter_url, linkedin_url, github_url, languages, interests,
  favorite_tv_shows, favorite_music, favorite_movies, favorite_books, favorite_games,
  study_place, work_place, work_position, work_verified, occupation, posts_count,
  followers_count, created_at, updated_at
`;

// The same viewer-bound policies apply to both sides of the left join.
export const PROFILE_WITH_BADGES = `${PROFILE_FIELDS},
  grants:user_badges!user_badges_user_id_fkey(${BADGE_FIELDS})`;

/**
 * Fetches all badge grants for a user and splits them by slot + acceptance.
 * RLS already filters to public+accepted rows for non-owner viewers; if the
 * caller IS the owner, additional pending rows come back via the
 * `user_badges_select_self` policy.
 */
export async function fetchProfileBadges(userId: string): Promise<{
  insignias: ProfileBadge[];
  badges: ProfileBadge[];
  pendingBadges: ProfileBadge[];
}> {
  const { data, error } = await supabase
    .from('user_badges')
    .select(BADGE_FIELDS)
    .eq('user_id', userId)
    .is('revoked_at', null)
    .order('awarded_at', { ascending: true });

  if (error) {
    console.error('[fetchProfileBadges]', error);
    return { insignias: [], badges: [], pendingBadges: [] };
  }

  return groupBadges((data ?? []) as unknown as UserBadgeJoinedRow[]);
}

export function groupBadges(rows: UserBadgeJoinedRow[]) {
  const insignias: ProfileBadge[] = [];
  const badges: ProfileBadge[] = [];
  const pendingBadges: ProfileBadge[] = [];

  for (const r of rows) {
    const mapped = mapBadge(r);
    if (!mapped) continue;
    // Skip soft-deleted or private badges (RLS may still surface them to admin viewers).
    if (r.badge?.deleted_at) continue;
    if (r.badge?.visibility !== 'public') continue;

    if (mapped.acceptanceStatus === 'pending') {
      pendingBadges.push(mapped);
      continue;
    }
    if (mapped.acceptanceStatus !== 'accepted' || r.is_hidden) continue;
    if (mapped.slot === 'insignia') insignias.push(mapped);
    else badges.push(mapped);
  }

  return { insignias, badges, pendingBadges };
}
