import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import type { MessageReceivedEvent, MessagesReadEvent } from '../types'
import { fetchDecryptedContent, isEncryptedContent } from './messageCipher'
import { rowToMessage, type DbMessageRow } from './messageRows'

interface ChatEvents {
  includes: (conversationId: string) => boolean
  onMessage: (event: MessageReceivedEvent) => void
  onRead: (event: MessagesReadEvent) => void
  readFilter?: string
}

export function subscribeChatEvents(userId: string, events: ChatEvents) {
  let active = true
  const messages = subscribeToTable<DbMessageRow>({
    channel: `chat:user:${userId}:messages`,
    table: 'messages',
    events: ['INSERT'],
    onChange: ({ new: value }) => {
      const row = value as DbMessageRow
      if (!active || !row.id || !events.includes(row.conversation_id)) return
      const deliver = (content: string) =>
        events.onMessage({
          message: rowToMessage({ ...row, content }),
          conversationId: row.conversation_id,
        })
      if (isEncryptedContent(row.content)) {
        void fetchDecryptedContent(row.conversation_id, row.id).then((plain) => {
          if (plain !== null && active && events.includes(row.conversation_id)) deliver(plain)
        })
      } else {
        deliver(row.content)
      }
    },
  })

  const reads = subscribeToTable<{ conversation_id: string; user_id: string }>({
    channel: `chat:user:${userId}:reads`,
    table: 'conversation_participants',
    filter: events.readFilter,
    events: ['UPDATE'],
    onChange: ({ new: row }) => {
      if (!active || !row.user_id || !events.includes(row.conversation_id)) return
      events.onRead({ conversationId: row.conversation_id, userId: row.user_id })
    },
  })

  return () => {
    active = false
    unsubscribe(messages)
    unsubscribe(reads)
  }
}
