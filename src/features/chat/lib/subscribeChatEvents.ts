import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import type { MessageReceivedEvent, MessagesReadEvent } from '../types'
import { listenForMessageInserts } from './messageInserts'
import { rowToMessage } from './messageRows'

export type ChatChannel = 'memberships' | 'messages'

interface ChatEvents {
  onMessage: (event: MessageReceivedEvent) => void
  onRead: (event: MessagesReadEvent) => void
  readFilter?: string
  onMembershipAdded?: () => void
  onJoined?: (source: ChatChannel) => void
  onInterrupted?: (source: ChatChannel) => void
}

export function subscribeChatEvents(userId: string, events: ChatEvents) {
  let closed = false
  const inserts = listenForMessageInserts(
    userId,
    row => events.onMessage({ message: rowToMessage(row), conversationId: row.conversation_id }),
    () => events.onJoined?.('messages'),
    () => events.onInterrupted?.('messages'),
  )
  const reads = subscribeToTable<{ conversation_id: string; user_id: string; last_read_at?: string }>({
    channel: `chat:user:${userId}:reads`,
    table: 'conversation_participants',
    waitForSession: true,
    filter: events.readFilter,
    events: events.onMembershipAdded ? ['UPDATE', 'INSERT'] : ['UPDATE'],
    onReplicationReady: () => events.onJoined?.('memberships'),
    onReplicationInterrupted: () => events.onInterrupted?.('memberships'),
    onChange: ({ new: row, eventType }) => {
      if (closed || !row.user_id) return
      if (eventType === 'INSERT') {
        if (row.user_id === userId) events.onMembershipAdded?.()
      } else if (inserts.includes(row.conversation_id)) {
        events.onRead({ conversationId: row.conversation_id, userId: row.user_id, lastReadAt: row.last_read_at })
      }
    },
  })

  return {
    setConversations: inserts.setConversations,
    stop() {
      closed = true
      unsubscribe(reads)
      inserts.stop()
    },
  }
}
