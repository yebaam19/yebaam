'use client'

/**
 * UserPosts Component
 *
 * Lista de publicaciones recientes del perfil
 * Integrado con el sistema de posts y PostCard
 */

import PostCard from '@/app/(app)/feed/post/components/PostCard'
import type { Post } from '@/app/(app)/feed/post/interfaces/post.interfaces'
import { usePostStore } from '@/app/(app)/feed/post/stores/post.store'
import { PostCardSkeleton } from '../skeletons/PostCardSkeleton'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState } from 'react'

interface UserPostsProps {
  userId: string
  isOwnProfile?: boolean
}

export default function UserPosts({ userId, isOwnProfile = false }: UserPostsProps) {
  const t = useTranslations('profile')
  const posts = usePostStore((state) => state.posts)
  const fetchUserPosts = usePostStore((state) => state.fetchUserPosts)
  const fetchMyPosts = usePostStore((state) => state.fetchMyPosts)
  const [loadedId, setLoadedId] = useState<string>()

  const requested = useRef<string | null>(null)
  useEffect(() => {
    if (requested.current === userId) return
    requested.current = userId
    const request = isOwnProfile ? fetchMyPosts({ limit: 20 }) : fetchUserPosts(userId, { limit: 20 })
    void request.then(() => {
      if (requested.current === userId) setLoadedId(userId)
    })
  }, [userId, isOwnProfile, fetchUserPosts, fetchMyPosts])

  // Filtrar posts del usuario específico desde el store y eliminar duplicados
  const userPosts = useMemo(() => {
    if (!posts || !Array.isArray(posts)) return []

    // Filtrar por userId
    const filtered = posts.filter((post: Post) => post.author.id === userId)

    // Eliminar duplicados por ID
    const seen = new Set<string>()
    return filtered.filter((post: Post) => {
      if (seen.has(post.id)) {
        return false
      }
      seen.add(post.id)
      return true
    })
  }, [posts, userId])

  if (loadedId !== userId && !userPosts.length) {
    return <div role="status"><span className="sr-only">{t('userPosts.loading')}</span><PostCardSkeleton /></div>
  }

  if (userPosts.length === 0) {
    return (
      <div className="rounded-xl bg-white p-8 text-center shadow-sm dark:bg-gray-800">
        <p className="text-muted-foreground">
          {isOwnProfile ? t('posts.emptyOwn') : t('posts.emptyOther')}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {userPosts.map((post: Post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </div>
  )
}
