'use client';

import CreatePostCard from '@/components/CreatePostCard/CreatePostCard';
import dynamic from 'next/dynamic';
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
  hasCurrentUser: boolean;
  activeTab: TabType;
  onCreatePost: () => void;
}

export default function ProfileTabPanels({
  user,
  loggedInUserId,
  isOwnProfile,
  hasCurrentUser,
  activeTab,
  onCreatePost,
}: ProfileTabPanelsProps) {
  return (
    <div className="mx-auto max-w-5xl min-w-0 p-3 sm:p-4">
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-4">
        {/* Main Content */}
        <div className="min-w-0 lg:col-span-3">
          <div className="mx-auto max-w-3xl min-w-0">
            {activeTab === 'publicaciones' && (
              <div className="space-y-6">
                {isOwnProfile && hasCurrentUser && (
                  <Suspense fallback={null}>
                    <CreatePostCard
                      user={{
                        avatar: user.avatarUrl || undefined,
                        username: user.username,
                        firstName: user.firstName,
                        lastName: user.lastName,
                      }}
                      onCreateClick={onCreatePost}
                    />
                  </Suspense>
                )}
                <UserPosts userId={user.userId} isOwnProfile={isOwnProfile} />
              </div>
            )}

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
          </div>
        </div>

        {/* Sidebar - always visible */}
        <div className="min-w-0 lg:col-span-1">
          <div className="lg:sticky lg:top-[calc(7rem+env(safe-area-inset-top,0px))]">
            <ProfileSidebar user={user} loggedInUserId={loggedInUserId} />
          </div>
        </div>
      </div>
    </div>
  );
}
