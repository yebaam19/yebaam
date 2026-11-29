import { useAuthStore } from '@/features/auth/store/auth.store'
import { useEffect, useMemo } from 'react'
import { chatActions } from '../lib/chatActions'
import { applyInboxMessage, retainInboxRealtime } from '../lib/inboxRealtime'
import { useChatStore } from '../store/chat.store'
import type { MessageMedia } from '../types'

export function useChat() {
  const userId = useAuthStore((state) => state.user?.id)
  const conversations = useChatStore((state) => state.conversations)
  const activeConversationId = useChatStore((state) => state.activeConversationId)
  const isLoadingConversations = useChatStore((state) => state.isLoadingConversations)
  const { loadConversations, setActiveConversation, resetUnreadCount } = useChatStore.getState()
  const totalUnreadCount = useMemo(
    () => conversations.reduce((total, conv) => total + conv.unreadCount, 0),
    [conversations]
  )
  const { chatSocket, sendMessage: sendMessageSocket, markAsRead } = chatActions
  const isConnected = Boolean(userId)
  useEffect(() => {
    if (!userId) return
    const release = retainInboxRealtime(userId)
    void loadConversations()
    return release
  }, [loadConversations, userId])
  const sendMessage = async (conversationId: string, content?: string, media?: MessageMedia) => {
    // Validar que haya al menos contenido o media
    if (!content?.trim() && !media) {
      throw new Error('El mensaje debe tener contenido o media')
    }

    const message = await sendMessageSocket({ conversationId, content: content || undefined, media })
    if (message && userId) applyInboxMessage(userId, message)
    return message
  }

  const openConversation = async (conversationId: string) => {
    setActiveConversation(conversationId)
    await markAsRead(conversationId)
    if (useAuthStore.getState().user?.id === userId) resetUnreadCount(conversationId)
  }

  const closeConversation = async (conversationId: string) => {
    if (useChatStore.getState().activeConversationId === conversationId) setActiveConversation(null)
  }

  return {
    conversations,
    activeConversationId,
    isLoadingConversations,
    isConnected,
    totalUnreadCount,
    openConversation,
    closeConversation,
    sendMessage,
    loadConversations,
    chatSocket,
  }
}
