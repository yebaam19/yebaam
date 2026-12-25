'use client';

import CreatePostCard from '@/components/CreatePostCard/CreatePostCard';
import dynamic from 'next/dynamic';
import { ProfilePostColumns } from '@/features/profile/components/profile/ProfileLayout';
import ProfileSidebar from '@/features/profile/components/profile/ProfileSidebar';
import UserPosts from '@/features/profile/components/profile/UserPosts';
import { ProfilePanelSkeleton } from '@/features/profile/components/skeletons/ProfilePanelSkeleton';
import type { UserProfile } from '@/features/profile/interfaces/profile.interfaces';
import { Suspense } from 'react';
import type { TabType } from './ProfileTabsNav';

const AboutMe = dynamic(() => import('@/features/profile/components/profile/AboutMe'));
const UserFriends = dynamic(() => import('@/features/profile/components/profile/UserFriends'));
const UserFamilies = dynamic(() => import('@/features/profile/components/profile/UserFamilies'));
const UserPets = dynamic(() => import('@/features/pets/components/UserPets'));
const UserPhotos = dynamic(() => import('@/features/profile/components/profile/UserPhotos').then(m => m.UserPhotos));
const UserVideos = dynamic(() => import('@/features/profile/components/profile/UserVideos').then(m => m.UserVideos));

interface ProfileTabPanelsProps {
  user: UserProfile;
  loggedInUserId: string;
  isOwnProfile: boolean;
  activeTab: TabType;
  onCreatePost: () => void;
}

export default function ProfileTabPanels({
  user,
  loggedInUserId,
  isOwnProfile,
  activeTab,
  onCreatePost,
}: ProfileTabPanelsProps) {
  return (
    <div id="profile-content" className="mx-auto max-w-5xl scroll-mt-[calc(6.5rem+env(safe-area-inset-top,0px))] px-3 pt-4 pb-10 sm:px-6 sm:pt-5">
      {activeTab === 'publicaciones' ? (
        <ProfilePostColumns sidebar={<ProfileSidebar user={user} loggedInUserId={loggedInUserId} />}>
          {isOwnProfile && (
            <CreatePostCard
              user={{
                avatar: user.avatarUrl || undefined,
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName,
              }}
              onCreateClick={onCreatePost}
            />
          )}
          <UserPosts userId={user.userId} isOwnProfile={isOwnProfile} />
        </ProfilePostColumns>
      ) : (
        <Suspense fallback={<ProfilePanelSkeleton grid={activeTab === 'fotos' || activeTab === 'videos'} />}>
          {activeTab === 'acerca-de' && <AboutMe user={user} loggedInUserId={loggedInUserId} />}
          {activeTab === 'amigos' && <UserFriends userId={user.userId} isOwnProfile={isOwnProfile} />}
          {activeTab === 'familias' && <UserFamilies userId={user.userId} isOwnProfile={isOwnProfile} />}
          {activeTab === 'mascotas' && (
            <UserPets userId={user.userId} ownerUsername={user.username} isOwnProfile={isOwnProfile} />
          )}
          {activeTab === 'fotos' && <UserPhotos userId={user.userId} />}
          {activeTab === 'videos' && <UserVideos userId={user.userId} />}
        </Suspense>
      )}
    </div>
  );
}
