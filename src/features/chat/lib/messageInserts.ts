import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import { fetchDecryptedContent, isEncryptedContent } from './messageCipher'
import type { DbMessageRow } from './messageRows'

type Listener = {
  ids: Set<string>
  receive: (row: DbMessageRow) => void
  ready?: (reconnected: boolean) => void
  interrupted?: () => void
}

// Postgres Changes evaluates every INSERT binding. Share one filtered stream
// across the inbox and open threads while keeping each consumer's own scope.
const streams = new Map<string, ReturnType<typeof createStream>>()
const FILTER_SIZE = 100

function createStream(userId: string) {
  const listeners = new Set<Listener>()
  const seen = new Set<string>()
  let ids = new Set<string>()
  let active: ReturnType<typeof subscribeToTable> | null = null
  let pending: ReturnType<typeof subscribeToTable> | null = null

  function receive(row: DbMessageRow) {
    if (!row.id || !ids.has(row.conversation_id) || seen.has(row.id)) return
    // A row can arrive on both filters while membership changes.
    seen.add(row.id)
    if (seen.size > 1024) seen.delete(seen.values().next().value!)
    const targets = [...listeners].filter(listener => listener.ids.has(row.conversation_id))
    const deliver = (message: DbMessageRow) => {
      for (const listener of targets) {
        if (listeners.has(listener) && listener.ids.has(row.conversation_id)) listener.receive(message)
      }
    }
    if (!isEncryptedContent(row.content)) return deliver(row)
    void fetchDecryptedContent(row.conversation_id, row.id).then(content => {
      if (content === null) seen.delete(row.id)
      else deliver({ ...row, content })
    })
  }

  function refresh() {
    const next = new Set<string>()
    for (const listener of listeners) for (const id of listener.ids) next.add(id)
    if (ids.size === next.size && [...next].every(id => ids.has(id))) return
    ids = next
    if (pending) unsubscribe(pending)
    pending = null
    if (!ids.size) {
      if (active) unsubscribe(active)
      active = null
      seen.clear()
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
      waitForSession: true,
      filter: filters.length === 1 ? filters[0] : filters,
      events: ['INSERT'],
      onReplicationInterrupted() {
        if (active !== channel && pending !== channel) return
        for (const listener of listeners) listener.interrupted?.()
      },
      onReplicationReady() {
        const reconnected = active === channel
        if (!reconnected) {
          if (pending !== channel) return
          if (active) unsubscribe(active)
          active = channel
          pending = null
        }
        for (const listener of listeners) listener.ready?.(reconnected)
      },
      onChange({ new: row }) {
        if (active === channel || pending === channel) receive(row as DbMessageRow)
      },
    })
    pending = channel
  }

  return { listeners, refresh }
}

export function listenForMessageInserts(
  userId: string, receive: Listener['receive'], ready?: Listener['ready'], interrupted?: Listener['interrupted'],
) {
  const stream = streams.get(userId) ?? createStream(userId)
  streams.set(userId, stream)
  const listener: Listener = { ids: new Set(), receive, ready, interrupted }
  stream.listeners.add(listener)
  return {
    includes: (id: string) => listener.ids.has(id),
    setConversations(ids: string[]) {
      if (!stream.listeners.has(listener)) return
      listener.ids = new Set(ids)
      stream.refresh()
    },
    stop() {
      if (!stream.listeners.delete(listener)) return
      stream.refresh()
      if (!stream.listeners.size) streams.delete(userId)
    },
  }
}
