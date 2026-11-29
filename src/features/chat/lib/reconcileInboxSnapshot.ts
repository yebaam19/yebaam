import type { Conversation } from '../types'

// The list endpoint returns a preview and last-read watermark. Unread counts
// are session-local. Preserve live events received while fetching a snapshot.
export function reconcileInboxSnapshot(fetched: Conversation[], live: Conversation[], before: Conversation[]) {
  const byId = new Map(live.map((item) => [item.id, item]))
  const initial = new Map(before.map((item) => [item.id, item]))
  const restored = fetched.map((item) => {
    const current = byId.get(item.id)
    if (!current) return item
    const snapshotTime = item.lastMessage ? new Date(item.lastMessage.createdAt).getTime() : -Infinity
    const liveTime = current.lastMessage ? new Date(current.lastMessage.createdAt).getTime() : -Infinity
    const changedDuringRead = current.lastMessage !== initial.get(item.id)?.lastMessage
    const isNewer = changedDuringRead && current.lastMessage !== null && liveTime >= snapshotTime
    const serverRead = item.lastReadAt ? new Date(item.lastReadAt).getTime() : -Infinity
    const localRead = current.lastReadAt ? new Date(current.lastReadAt).getTime() : -Infinity
    const readTime = Math.max(serverRead, localRead)
    return {
      ...item,
      lastReadAt: localRead > serverRead ? current.lastReadAt : item.lastReadAt,
      updatedAt: isNewer ? current.updatedAt : item.updatedAt,
      lastMessage: isNewer ? current.lastMessage : item.lastMessage,
      unreadCount: readTime >= liveTime ? item.unreadCount : current.unreadCount,
    }
  })
  const fetchedIds = new Set(fetched.map((item) => item.id))
  return [...restored, ...live.filter((item) => !initial.has(item.id) && !fetchedIds.has(item.id))]
}
