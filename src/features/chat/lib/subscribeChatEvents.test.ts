import type { SubscribeToTableOptions } from '@/utils/supabase/realtime'
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import { beforeEach, expect, it, vi } from 'vitest'
import { fetchDecryptedContent } from './messageCipher'
import type { DbMessageRow } from './messageRows'
import { subscribeChatEvents } from './subscribeChatEvents'

vi.mock('@/utils/supabase/realtime', () => ({ subscribeToTable: vi.fn(() => ({})), unsubscribe: vi.fn() }))
vi.mock('./messageCipher', () => ({
  isEncryptedContent: (value: string) => value.startsWith('encrypted:'),
  fetchDecryptedContent: vi.fn(),
}))
beforeEach(() => vi.clearAllMocks())
const events = () => ({ onMessage: vi.fn(), onRead: vi.fn(), onJoined: vi.fn(), onMembershipAdded: vi.fn() })
const bindings = () =>
  vi.mocked(subscribeToTable).mock.calls.map(([options]) => options as SubscribeToTableOptions<DbMessageRow>)
function send(binding: SubscribeToTableOptions<DbMessageRow>, id: string, conversationId = 'first', content = 'text') {
  binding.onChange({
    eventType: 'INSERT',
    schema: 'public',
    table: 'messages',
    old: {},
    new: { id, conversation_id: conversationId, sender_id: 'peer', content, created_at: '2026-01-01' } as DbMessageRow,
  })
}

it('keeps one channel with filters of at most 100 values; empty and reordered memberships do not subscribe', () => {
  const scope = subscribeChatEvents('viewer', events())
  scope.setConversations([])
  expect(bindings().map((s) => s.table)).toEqual(['conversation_participants'])
  const ids = Array.from({ length: 101 }, (_, i) => String(i).padStart(3, '0'))
  scope.setConversations(ids)
  scope.setConversations([...ids].reverse())
  expect(bindings()).toHaveLength(2)
  expect(bindings()[1].filter).toEqual([
    `conversation_id=in.(${ids.slice(0, 100).join(',')})`,
    'conversation_id=in.(100)',
  ])
  bindings()[1].onReplicationReady?.()
  scope.setConversations([])
  expect(unsubscribe).toHaveBeenCalledTimes(1)
  scope.stop()
  expect(unsubscribe).toHaveBeenCalledTimes(2)
})

it('holds the current filter until replication is ready, delivers each row once and recovers on rejoin', () => {
  const handlers = events()
  const scope = subscribeChatEvents('viewer', handlers)
  scope.setConversations(['first'])
  const original = bindings()[1]
  original.onReplicationReady?.()
  scope.setConversations(['first', 'second'])
  const replacement = bindings()[2]
  send(original, 'one')
  send(replacement, 'one')
  expect(handlers.onMessage).toHaveBeenCalledTimes(1)
  expect(unsubscribe).not.toHaveBeenCalled()
  replacement.onReplicationReady?.()
  expect(unsubscribe).toHaveBeenCalledTimes(1)
  send(original, 'obsolete')
  send(replacement, 'second-msg', 'second')
  expect(handlers.onMessage).toHaveBeenCalledTimes(2)
  replacement.onReplicationReady?.()
  expect(handlers.onJoined).toHaveBeenCalledTimes(3)
  expect(unsubscribe).toHaveBeenCalledTimes(1)
  scope.stop()
})

it('drops a decrypted row if the viewer leaves during the HTTP read', async () => {
  const handlers = events()
  const scope = subscribeChatEvents('viewer', handlers)
  scope.setConversations(['first'])
  let resolve!: (value: string) => void
  vi.mocked(fetchDecryptedContent).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    })
  )
  send(bindings()[1], 'cipher', 'first', 'encrypted:x')
  scope.setConversations([])
  resolve('plain')
  await Promise.resolve()
  expect(handlers.onMessage).not.toHaveBeenCalled()
  scope.stop()
})
