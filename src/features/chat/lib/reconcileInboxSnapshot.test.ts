import { expect, it } from 'vitest'
import type { Conversation } from '../types'
import { ConversationType } from '../types'
import { reconcileInboxSnapshot } from './reconcileInboxSnapshot'

const date = (seconds: number) => new Date(seconds * 1000)
function thread(id: string, seconds = 0): Conversation {
  return {
    id,
    type: ConversationType.DIRECT,
    participantIds: [],
    name: id,
    avatar: null,
    lastMessage: { id: `${id}-${seconds}`, content: 'preview', senderId: 'peer', createdAt: date(seconds) },
    lastReadAt: null,
    unreadCount: 0,
    createdAt: date(0),
    updatedAt: date(seconds),
  }
}
it('preserves newer preview, local unread events and concurrent additions without restoring revoked memberships', () => {
  const before = [thread('kept', 1), thread('removed', 1)]
  const recent = { ...thread('kept', 3), unreadCount: 4 }
  const local = thread('created')
  const result = reconcileInboxSnapshot([thread('kept', 2)], [recent, before[1], local], before)
  expect(result).toEqual([recent, local])
})
it('restores a server-side deletion and clears counters covered by a read on another device', () => {
  const before = [{ ...thread('kept', 3), unreadCount: 4 }]
  const snapshot = { ...thread('kept', 2), lastReadAt: date(3) }
  expect(reconcileInboxSnapshot([snapshot], before, before)).toEqual([snapshot])
})
