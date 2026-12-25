import { supabase } from '@/utils/supabase/client'
import { withRetry } from '@/utils/supabase/with-retry'
import type { Conversation } from '../types'
import { inboxPage } from './inboxPage'

type InboxMarker = {
  conversation_id: string
  last_read_at: string | null
  conversation: {
    updated_at: string
    messages: { id: string; updated_at: string }[]
  }
}

// Preserve Postgres microseconds for JSON timestamps. Local read receipts can be Dates.
function sameTime(local: Date | string | null | undefined, remote: string | null | undefined) {
  return local instanceof Date ? !!remote && local.getTime() === Date.parse(remote) : local === remote
}

// The first snapshot precedes the filtered message subscription. Catch up without
// downloading message bodies, media, group members or profiles a second time.
export async function inboxMatches(userId: string, snapshot: Conversation[]) {
  const { data, error } = await withRetry(() =>
    inboxPage(supabase, userId, 'updated_at,messages(id,updated_at)')
      .overrideTypes<InboxMarker[], { merge: false }>()
  )
  if (error || !data || data.length !== snapshot.length) return false
  const rooms = new Map(snapshot.map(room => [room.id, room]))
  return data.every(({ conversation_id, last_read_at, conversation }) => {
    const room = rooms.get(conversation_id)
    const preview = conversation.messages[0]
    return room && sameTime(room.lastReadAt, last_read_at) &&
      sameTime(room.updatedAt, conversation.updated_at) &&
      room.lastMessage?.id === preview?.id &&
      sameTime(room.lastMessage?.updatedAt, preview?.updated_at)
  })
}
