import { useAuthStore } from '@/features/auth/store/auth.store'
import { useChatStore } from '../store/chat.store'
import type { Message } from '../types'
import { subscribeChatEvents } from './subscribeChatEvents'

const sessions = new Map<string, { consumers: number; stop: () => void }>()

/** Every mounted inbox surface shares the same Zustand store and row listeners. */
export function retainInboxRealtime(userId: string) {
  let session = sessions.get(userId)
  if (!session) {
    const stop = subscribeChatEvents(userId, {
      includes: (id) =>
        useAuthStore.getState().user?.id === userId &&
        useChatStore.getState().conversations.some((conversation) => conversation.id === id),
      readFilter: `user_id=eq.${userId}`,
      onRead: ({ conversationId, userId: reader }) => {
        if (reader === userId) useChatStore.getState().resetUnreadCount(conversationId)
      },
      onMessage: ({ message }) => applyInboxMessage(userId, message),
    })
    session = { consumers: 0, stop }
    sessions.set(userId, session)
  }
  const shared = session
  shared.consumers++
  return () => {
    if (--shared.consumers === 0) {
      shared.stop()
      sessions.delete(userId)
    }
  }
}

export function applyInboxMessage(userId: string, message: Message) {
  if (useAuthStore.getState().user?.id !== userId) return
  const state = useChatStore.getState()
  const conversation = state.conversations.find((item) => item.id === message.conversationId)
  if (!conversation || conversation.lastMessage?.id === message.id) return
  const unread = message.senderId !== userId && state.activeConversationId !== conversation.id
  // HTTP acknowledgements and decrypted row events can finish out of order.
  const isLatest =
    !conversation.lastMessage || new Date(message.createdAt) >= new Date(conversation.lastMessage.createdAt)
  if (!isLatest && !unread) return
  const { id, content, senderId, createdAt, media } = message
  state.updateConversation({
    ...conversation,
    lastMessage: isLatest ? { id, content, senderId, createdAt, media } : conversation.lastMessage,
    updatedAt: isLatest ? createdAt : conversation.updatedAt,
    unreadCount: conversation.unreadCount + Number(unread),
  })
}
