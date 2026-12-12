'use client'

import dynamic from 'next/dynamic'
import { memo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useShallow } from 'zustand/react/shallow'
import { toast } from 'sonner'

import { useAuth } from '@/features/auth'
import { cn } from '@/lib/utils'
import { getUserDisplayName } from '@/lib/user-helpers'
import type { Post } from '../interfaces/post.interfaces'
import { usePostStore } from '../stores/post.store'
import PostMedia from './PostMedia'
import { PostCardContent } from './post-card/PostCardContent'
import { PostCardFooter } from './post-card/PostCardFooter'
import { PostCardHeader } from './post-card/PostCardHeader'

const DeletePostModal = dynamic(() => import('./DeletePostModal'), { ssr: false })
const CommentList = dynamic(
  () => import('@/app/(app)/feed/comments/components/CommentList').then((mod) => mod.CommentList),
  {
    ssr: false,
    loading: () => <div role="status" className="p-4 text-sm text-neutral-500">Cargando comentarios…</div>,
  },
)
const ReactionListModal = dynamic(
  () => import('@/app/(app)/feed/reacions/components/ReactionListModal/ReactionListModal').then((mod) => mod.ReactionListModal),
  { ssr: false },
)

interface PostCardProps {
  post: Post
  className?: string
  /**
   * Opt-in override for the reaction summary click. When omitted, the card
   * opens its own embedded ReactionListModal — that's how the feed timeline,
   * profile grids, and any other surface get the "who reacted" list for
   * free. Pass a callback only when the host page wants to manage modal
   * state itself (e.g. the post-detail page already does).
   */
  onShowReactions?: () => void
  /**
   * Marca el primer post visible del timeline: solo su primera imagen se
   * precarga (candidata a LCP); las demás cargan lazy.
   */
  lcpCandidate?: boolean
}

function PostCard({ post, className, onShowReactions, lcpCandidate = false }: PostCardProps) {
  const t = useTranslations('feed')
  const { user } = useAuth()
  const { deletePost, openEditModal } = usePostStore(
    useShallow((s) => ({ deletePost: s.deletePost, openEditModal: s.openEditModal }))
  )
  const [showComments, setShowComments] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [hasOpenedDeleteModal, setHasOpenedDeleteModal] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [reactionsModalOpen, setReactionsModalOpen] = useState(false)
  const [hasOpenedReactionsModal, setHasOpenedReactionsModal] = useState(false)

  if (!post || !post.author || !post.id) return null

  const isOwner = user?.id === post.author.id
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isOptimistic = Boolean((post as any).isOptimistic)

  const handleConfirmDelete = async () => {
    setIsDeleting(true)
    try {
      await deletePost(post.id, post.businessId)
    } finally {
      setIsDeleting(false)
      setShowDeleteModal(false)
    }
  }

  const handleShare = async () => {
    if (typeof window === 'undefined') return
    const url = post.businessSlug
      ? `${window.location.origin}/negocios/${post.businessSlug}`
      : `${window.location.origin}/${post.author.username}/posts/${post.id}`
    const shareData = {
      title: t('post.shareTitle', { author: post.businessName ?? getUserDisplayName(post.author) }),
      text: post.content?.slice(0, 140) ?? '',
      url,
    }

    try {
      if (navigator.share && navigator.canShare?.(shareData)) {
        await navigator.share(shareData)
        return
      }
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return
    }

    try {
      await navigator.clipboard.writeText(url)
      toast.success(t('post.shareLinkCopied'))
    } catch {
      toast.error(t('post.shareLinkError'))
    }
  }

  return (
    <article
      data-keep-mounted={showComments || showDeleteModal || reactionsModalOpen || undefined}
      className={cn(
        'rounded-xl bg-white shadow-sm dark:bg-neutral-900',
        isOptimistic && 'pointer-events-none opacity-70',
        className,
      )}
    >
      <PostCardHeader
        post={post}
        isOwner={isOwner}
        isOptimistic={isOptimistic}
        onEdit={() => openEditModal(post)}
        onDeleteClick={() => {
          setHasOpenedDeleteModal(true)
          setShowDeleteModal(true)
        }}
      />

      <PostCardContent post={post} />

      {post.mediaFiles && post.mediaFiles.length > 0 && (
        <PostMedia
          mediaFiles={post.mediaFiles}
          isLiveStream={post.content?.includes(' Transmisión en vivo finalizada')}
          lcpCandidate={lcpCandidate}
        />
      )}

      <PostCardFooter
        post={post}
        onShowReactions={onShowReactions ?? (() => {
          setHasOpenedReactionsModal(true)
          setReactionsModalOpen(true)
        })}
        onToggleComments={() => setShowComments((v) => !v)}
        onShare={handleShare}
      />

      {showComments && (
        <div className="border-t border-neutral-200 dark:border-neutral-800">
          <CommentList postId={post.id} showInput maxHeight="400px" />
        </div>
      )}

      {hasOpenedDeleteModal && (
        <DeletePostModal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={handleConfirmDelete}
          isDeleting={isDeleting}
        />
      )}

      {!onShowReactions && hasOpenedReactionsModal && (
        <ReactionListModal
          isOpen={reactionsModalOpen}
          onClose={() => setReactionsModalOpen(false)}
          postId={post.id}
        />
      )}
    </article>
  )
}

export default memo(PostCard, (prevProps, nextProps) => {
  return (
    prevProps.post.id === nextProps.post.id &&
    prevProps.post.content === nextProps.post.content &&
    prevProps.post.backgroundColor === nextProps.post.backgroundColor &&
    prevProps.post.updatedAt === nextProps.post.updatedAt &&
    prevProps.post.reactionsCount === nextProps.post.reactionsCount &&
    prevProps.className === nextProps.className &&
    prevProps.onShowReactions === nextProps.onShowReactions &&
    prevProps.lcpCandidate === nextProps.lcpCandidate
  )
})
