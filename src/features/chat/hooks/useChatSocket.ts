import { useAuthStore } from '@/features/auth/store/auth.store'
import { useEffect, useMemo, useRef } from 'react'
import { chatActions } from '../lib/chatActions'
import { subscribeChatEvents } from '../lib/subscribeChatEvents'
import { useChatStore } from '../store/chat.store'
import type { MessageReceivedEvent, MessagesReadEvent } from '../types'

interface UseChatSocketProps {
  onMessageReceived?: (event: MessageReceivedEvent) => void
  onMessagesRead?: (event: MessagesReadEvent) => void
  onError?: (error: string) => void
}

export function useChatSocket(callbacks: UseChatSocketProps = {}) {
  const userId = useAuthStore((state) => state.user?.id)
  const conversations = useChatStore((state) => state.conversations)
  const ids = useMemo(() => new Set(conversations.map((item) => item.id)), [conversations])
  const current = useRef({ callbacks, ids })
  useEffect(() => {
    current.current = { callbacks, ids }
  }, [callbacks, ids])

  useEffect(() => {
    if (!userId) return
    return subscribeChatEvents(userId, {
      includes: (id) => current.current.ids.has(id),
      onMessage: (event) => current.current.callbacks.onMessageReceived?.(event),
      onRead: (event) => current.current.callbacks.onMessagesRead?.(event),
    })
  }, [userId])

  return { ...chatActions, isConnected: Boolean(userId) }
}
