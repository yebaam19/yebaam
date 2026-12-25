import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import { useAuthStore } from '@/features/auth/store/auth.store'
import { useChatStore } from '../store/chat.store'
import type { Message } from '../types'
import { inboxMatches } from './checkInbox'
import { subscribeChatEvents, type ChatChannel } from './subscribeChatEvents'

type InboxChannel = ChatChannel | 'clears'
const sessions = new Map<string, { consumers: number; stop: () => void }>()

/** Every mounted inbox surface shares the same Zustand store and row listeners. */
export function retainInboxRealtime(userId: string) {
  const initialLoad = useChatStore.getState().loadConversations()
  let session = sessions.get(userId)
  if (!session) {
    let stopped = false
    let phase: 'loading' | 'joining' | 'checking' | 'live' = 'loading'
    const waiting = new Set<InboxChannel>(['memberships', 'clears', 'messages'])
    let joinTimeout: ReturnType<typeof setTimeout> | undefined
    let queued = false
    let refreshing = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const active = () => !stopped && useAuthStore.getState().user?.id === userId
    const refresh = () => {
      if (!active()) return
      phase = 'live'
      waiting.clear()
      clearTimeout(joinTimeout)
      joinTimeout = undefined
      queued = true
      if (refreshing || timer !== undefined) return
      timer = setTimeout(
        async () => {
          timer = undefined
          queued = false
          if (!active()) return
          refreshing = true
          try {
            await useChatStore.getState().loadConversations(true, true)
          } finally {
            refreshing = false
            if (queued) refresh()
          }
        },
        100 + Math.random() * 150
      )
    }

    // A socket outage can interrupt all three filters. Wait for the affected
    // ones to resume, but don't let a stalled channel block recovery forever.
    const reconcile = async () => {
      if (!active() || phase === 'loading') return
      const rooms = useChatStore.getState().conversations
      if (!rooms.length) waiting.delete('messages')
      if (waiting.size) {
        joinTimeout ??= setTimeout(refresh, 3000)
        return
      }
      clearTimeout(joinTimeout)
      joinTimeout = undefined
      if (phase !== 'joining') return refresh()
      phase = 'checking'
      const matches = await inboxMatches(userId, rooms).catch(() => false)
      if (phase === 'checking' && !matches) refresh()
      phase = 'live'
    }
    const onJoined = (source: InboxChannel) => {
      waiting.delete(source)
      void reconcile()
    }
    void initialLoad.then(() => {
      if (phase !== 'loading') return
      phase = 'joining'
      return reconcile()
    })
    // Hidden threads are outside the inbox message filter until a new insert.
    const clears = subscribeToTable<{
      user_id: string; conversation_id: string; cleared_at: string; hidden: boolean
    }>({
      channel: `chat:user:${userId}:clears`,
      table: 'conversation_clears',
      waitForSession: true,
      filter: `user_id=eq.${userId}`,
      events: ['INSERT', 'UPDATE'],
      onReplicationReady: () => onJoined('clears'),
      onReplicationInterrupted: () => waiting.add('clears'),
      onChange: ({ new: row }) => {
        if (!active() || row.user_id !== userId) return
        if (row.hidden) useChatStore.getState().applyClear(row.conversation_id, row.cleared_at)
        refresh()
      },
    })
    const events = subscribeChatEvents(userId, {
      readFilter: `user_id=eq.${userId}`,
      onMembershipAdded: refresh,
      onJoined,
      onInterrupted: source => waiting.add(source),
      onRead: ({ conversationId, userId: reader, lastReadAt }) => {
        if (reader === userId && active()) {
          useChatStore.getState().resetUnreadCount(conversationId, lastReadAt)
        }
      },
      onMessage: ({ message }) => applyInboxMessage(userId, message),
    })
    const updateIds = () => {
      const state = useChatStore.getState()
      events.setConversations(
        useAuthStore.getState().user?.id === userId ? state.conversations.map((item) => item.id) : []
      )
    }
    updateIds()
    const detach = useChatStore.subscribe((state, previous) => {
      if (state.conversations !== previous.conversations) updateIds()
    })
    session = {
      consumers: 0,
      stop() {
        stopped = true
        clearTimeout(joinTimeout)
        clearTimeout(timer)
        detach()
        unsubscribe(clears)
        events.stop()
      },
    }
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
  if (!conversation) return
  const alreadyRead = conversation.lastReadAt && new Date(message.createdAt) <= new Date(conversation.lastReadAt)
  const unread = message.senderId !== userId && state.activeConversationId !== conversation.id && !alreadyRead
  // A reconciliation snapshot can contain this message before its WAL event.
  // The transport deduplicates rows; only the event advances the local badge.
  if (!unread && conversation.lastMessage?.id === message.id) return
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
