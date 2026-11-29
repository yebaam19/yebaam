import { useAuthStore } from '@/features/auth/store/auth.store'
import { useEffect, useRef } from 'react'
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
  const current = useRef(callbacks)
  const channels = useRef<ReturnType<typeof subscribeChatEvents> | null>(null)
  useEffect(() => {
    current.current = callbacks
  }, [callbacks])

  useEffect(() => {
    if (!userId) return
    const events = subscribeChatEvents(userId, {
      onMessage: (event) => current.current.onMessageReceived?.(event),
      onRead: (event) => current.current.onMessagesRead?.(event),
    })
    channels.current = events
    return () => {
      channels.current = null
      events.stop()
    }
  }, [userId])
  useEffect(() => {
    channels.current?.setConversations(conversations.map((item) => item.id))
  }, [conversations, userId])

  return { ...chatActions, isConnected: Boolean(userId) }
}
