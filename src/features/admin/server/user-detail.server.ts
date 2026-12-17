import 'server-only';
import { cache } from 'react';
import { getServiceClient } from '@/utils/supabase/server';
import { isPlatformAdmin } from '@/app/(app)/foro/server/roles.server';
import { withImageVariant } from '@/lib/media/urls';

export interface AdminUserDetail {
  id: string;
  username: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  secondLastName: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  birthDate: string | null;
  gender: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  phoneNumber: string | null;
  occupation: string | null;
  workPlace: string | null;
  workPosition: string | null;
  workVerified: boolean | null;
  workVerifiedAt: string | null;
  studyPlace: string | null;
  languages: string[];
  interests: string[];
  verificationStatus: string | null;
  isVerified: boolean | null;
  verifiedAt: string | null;
  pioneerNumber: number | null;
  termsAcceptedAt: string | null;
  profileCompleted: boolean | null;
  friendsCount: number | null;
  followersCount: number | null;
  postsCount: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  lastActiveAt: string | null;
}

export const getAdminUserDetailByUsername = cache(async (username: string): Promise<AdminUserDetail | null> => {
  if (!(await isPlatformAdmin())) return null;
  const client = getServiceClient();
  const { data, error } = await client
    .from('profiles')
    .select(
      'id, username, first_name, middle_name, last_name, second_last_name, display_name, avatar_url, bio, birth_date, gender, country, state, city, phone_number, occupation, work_place, work_position, work_verified, work_verified_at, study_place, languages, interests, verification_status, is_verified, verified_at, pioneer_number, terms_accepted_at, profile_completed, friends_count, followers_count, posts_count, created_at, updated_at, last_active_at',
    )
    .eq('username', username)
    .maybeSingle();

  if (error || !data) return null;
  const r = data as unknown as Record<string, unknown>;
  return {
    id: r.id as string,
    username: (r.username as string | null) ?? null,
    firstName: (r.first_name as string | null) ?? null,
    middleName: (r.middle_name as string | null) ?? null,
    lastName: (r.last_name as string | null) ?? null,
    secondLastName: (r.second_last_name as string | null) ?? null,
    displayName: (r.display_name as string | null) ?? null,
    avatarUrl: r.avatar_url ? withImageVariant(r.avatar_url as string, 'avatar') : null,
    bio: (r.bio as string | null) ?? null,
    birthDate: (r.birth_date as string | null) ?? null,
    gender: (r.gender as string | null) ?? null,
    country: (r.country as string | null) ?? null,
    state: (r.state as string | null) ?? null,
    city: (r.city as string | null) ?? null,
    phoneNumber: (r.phone_number as string | null) ?? null,
    occupation: (r.occupation as string | null) ?? null,
    workPlace: (r.work_place as string | null) ?? null,
    workPosition: (r.work_position as string | null) ?? null,
    workVerified: (r.work_verified as boolean | null) ?? null,
    workVerifiedAt: (r.work_verified_at as string | null) ?? null,
    studyPlace: (r.study_place as string | null) ?? null,
    languages: (r.languages as string[] | null) ?? [],
    interests: (r.interests as string[] | null) ?? [],
    verificationStatus: (r.verification_status as string | null) ?? null,
    isVerified: (r.is_verified as boolean | null) ?? null,
    verifiedAt: (r.verified_at as string | null) ?? null,
    pioneerNumber: (r.pioneer_number as number | null) ?? null,
    termsAcceptedAt: (r.terms_accepted_at as string | null) ?? null,
    profileCompleted: (r.profile_completed as boolean | null) ?? null,
    friendsCount: (r.friends_count as number | null) ?? null,
    followersCount: (r.followers_count as number | null) ?? null,
    postsCount: (r.posts_count as number | null) ?? null,
    createdAt: (r.created_at as string | null) ?? null,
    updatedAt: (r.updated_at as string | null) ?? null,
    lastActiveAt: (r.last_active_at as string | null) ?? null,
  };
});

export interface AdminUserAuthIdentity {
  email: string | null;
  emailConfirmedAt: string | null;
  lastSignInAt: string | null;
  phone: string | null;
  provider: string | null;
}

/**
 * Registration identity (email, confirmación, último acceso). It lives in
 * `auth.users`, not in `profiles`, so it needs the service-role client.
 *
 * Why the extra guard: it is PII, and the `/admin/(protected)` layout also lets
 * forum moderators in — only platform admins get to see the email a user
 * registered with.
 */
export const getAdminUserAuthIdentity = cache(
  async (userId: string): Promise<AdminUserAuthIdentity | null> => {
    if (!(await isPlatformAdmin())) return null;
    try {
      const { data, error } = await getServiceClient().auth.admin.getUserById(userId);
      if (error || !data?.user) return null;
      const u = data.user;
      return {
        email: u.email ?? null,
        emailConfirmedAt: u.email_confirmed_at ?? null,
        lastSignInAt: u.last_sign_in_at ?? null,
        phone: u.phone ?? null,
        provider: (u.app_metadata?.provider as string | undefined) ?? null,
      };
    } catch (err) {
      // Missing SUPABASE_SERVICE_ROLE_KEY (or a transient Auth API failure)
      // must not take down the whole user-detail page.
      console.error('[admin] getAdminUserAuthIdentity failed:', err);
      return null;
    }
  },
);
