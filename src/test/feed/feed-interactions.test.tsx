import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CommentItem } from '@/app/(app)/feed/comments/components/CommentItem'
import type { Comment } from '@/app/(app)/feed/comments/interfaces/comment.interfaces'
import { useCameraPreview } from '@/app/(app)/feed/post/components/LiveVideoModal/useCameraPreview'

const getReplies = vi.hoisted(() => vi.fn())
vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'viewer' } }) }))
vi.mock('@/providers/socket-provider', () => ({ useSocket: () => ({}) }))
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('@/app/(app)/feed/comments/store/comment.store', () => ({ useCommentStore: () => ({}) }))
vi.mock('@/app/(app)/feed/comments/services/comment.service', () => ({ commentService: { getReplies } }))
vi.mock('@/app/(app)/feed/reacions/store/reaction.store', () => ({ useReactionStore: {} }))
vi.mock('@/app/(app)/feed/comments/components/CommentItem/CommentBody', () => ({
  CommentBody: ({ onToggleReplyInput }: { onToggleReplyInput: () => void }) =>
    <button onClick={onToggleReplyInput}>Responder</button>,
}))
vi.mock('@/app/(app)/feed/comments/components/CommentItem/CommentReplyComposer', () => ({
  CommentReplyComposer: ({ onReplyCreated }: { onReplyCreated: () => void }) =>
    <button onClick={onReplyCreated}>Enviar</button>,
}))
vi.mock('@/app/(app)/feed/comments/components/CommentItem/CommentRepliesSection', () => ({
  CommentRepliesSection: () => null,
}))

it('loads replies once when posting opens a collapsed thread', async () => {
  const comment = { id: 'root', postId: 'post', author: { id: 'author' }, repliesCount: 1 } as Comment
  getReplies.mockResolvedValue([])
  render(<CommentItem comment={comment} />)
  fireEvent.click(screen.getByText('Responder'))
  await act(async () => { fireEvent.click(screen.getByText('Enviar')) })
  expect(getReplies).toHaveBeenCalledExactlyOnceWith('post', 'root')
})

it('releases tracks when permission arrives after closing the camera', async () => {
  const media = Promise.withResolvers<MediaStream>()
  const stop = vi.fn()
  const getUserMedia = vi.fn(() => media.promise)
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  function Preview({ open }: { open: boolean }) {
    const { videoRef } = useCameraPreview(open)
    return <video ref={videoRef} />
  }
  try {
    const view = render(<Preview open />)
    view.rerender(<Preview open />)
    view.rerender(<Preview open={false} />)
    await act(async () => media.resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream))
    expect(getUserMedia).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})
