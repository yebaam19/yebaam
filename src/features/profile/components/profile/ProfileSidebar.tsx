'use client';

import type { UserProfile } from '../../interfaces/profile.interfaces';
import UserDetails from './UserDetails';
import ProfilePhotosPreview from './ProfilePhotosPreview';
import ProfileFriendsPreview from './ProfileFriendsPreview';
import ProfileInfoCard from './ProfileInfoCard';

interface ProfileSidebarProps {
  user: UserProfile;
  loggedInUserId: string;
}

export default function ProfileSidebar({ user, loggedInUserId }: ProfileSidebarProps) {
  return (
    <aside className="divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white text-gray-950 dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white">
      <ProfileInfoCard user={user} loggedInUserId={loggedInUserId} />
      <ProfilePhotosPreview userId={user.userId} username={user.username} />
      <ProfileFriendsPreview userId={user.userId} username={user.username} />
      <UserDetails user={user} loggedInUserId={loggedInUserId} />
    </aside>
  );
}
