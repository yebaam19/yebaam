import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import type { MessageReceivedEvent, MessagesReadEvent } from '../types'
import { fetchDecryptedContent, isEncryptedContent } from './messageCipher'
import { rowToMessage, type DbMessageRow } from './messageRows'

interface ChatEvents {
  onMessage: (event: MessageReceivedEvent) => void
  onRead: (event: MessagesReadEvent) => void
  readFilter?: string
  onMembershipAdded?: () => void
  onJoined?: () => void
}

// Realtime's IN operator permits up to 100 values per binding. Multiple
// bindings can share the same channel when a locally-created thread takes the
// store beyond the normal 100-conversation page.
const FILTER_SIZE = 100

export function subscribeChatEvents(userId: string, events: ChatEvents) {
  let closed = false
  let ids = new Set<string>()
  let active: ReturnType<typeof subscribeToTable> | null = null
  let pending: ReturnType<typeof subscribeToTable> | null = null
  let generation = 0
  const seenDuringHandoff = new Set<string>()
  const reads = subscribeToTable<{ conversation_id: string; user_id: string; last_read_at?: string }>({
    channel: `chat:user:${userId}:reads`,
    table: 'conversation_participants',
    filter: events.readFilter,
    events: events.onMembershipAdded ? ['UPDATE', 'INSERT'] : ['UPDATE'],
    onReplicationReady: events.onJoined,
    onChange: ({ new: row, eventType }) => {
      if (closed || !row.user_id) return
      if (eventType === 'INSERT') {
        if (row.user_id === userId) events.onMembershipAdded?.()
      } else if (ids.has(row.conversation_id)) {
        events.onRead({ conversationId: row.conversation_id, userId: row.user_id, lastReadAt: row.last_read_at })
      }
    },
  })

  function setConversations(next: string[]) {
    const nextIds = new Set(next)
    if (closed || (ids.size === nextIds.size && [...nextIds].every((id) => ids.has(id)))) return
    ids = nextIds
    const version = ++generation
    if (pending) unsubscribe(pending)
    pending = null
    if (!ids.size) {
      if (active) unsubscribe(active)
      active = null
      seenDuringHandoff.clear()
      return
    }
    const sorted = [...ids].sort()
    const filters: string[] = []
    for (let start = 0; start < sorted.length; start += FILTER_SIZE) {
      filters.push(`conversation_id=in.(${sorted.slice(start, start + FILTER_SIZE).join(',')})`)
    }
    const channel = subscribeToTable<DbMessageRow>({
      channel: `chat:user:${userId}:messages`,
      table: 'messages',
      filter: filters.length === 1 ? filters[0] : filters,
      events: ['INSERT'],
      onReplicationReady: () => {
        if (closed || version !== generation) return
        if (active && active !== channel) unsubscribe(active)
        active = channel
        pending = null
        events.onJoined?.()
      },
      onChange: ({ new: value }) => {
        const row = value as DbMessageRow
        if (closed || (channel !== active && channel !== pending) || !row.id || !ids.has(row.conversation_id)) return
        // A WAL event may be in flight on both channels while replacing the
        // membership filter. Bound replay memory even on a hot conversation.
        if (seenDuringHandoff.has(row.id)) return
        seenDuringHandoff.add(row.id)
        if (seenDuringHandoff.size > 1024) seenDuringHandoff.delete(seenDuringHandoff.values().next().value!)
        const deliver = (content: string) => {
          if (!closed && ids.has(row.conversation_id))
            events.onMessage({
              message: rowToMessage({ ...row, content }),
              conversationId: row.conversation_id,
            })
        }
        if (isEncryptedContent(row.content)) {
          void fetchDecryptedContent(row.conversation_id, row.id).then((plain) => {
            if (plain !== null) deliver(plain)
            else seenDuringHandoff.delete(row.id)
          })
        } else {
          deliver(row.content)
        }
      },
    })
    pending = channel
  }
  return {
    setConversations,
    stop() {
      closed = true
      unsubscribe(reads)
      if (active) unsubscribe(active)
      if (pending) unsubscribe(pending)
    },
  }
}
