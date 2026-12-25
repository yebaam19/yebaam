import { afterAll, afterEach, expect, it, vi } from 'vitest'
import { ConversationType, type Conversation } from '../types'
import { inboxMatches } from './checkInbox'

vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'local-test')
})
afterEach(() => vi.unstubAllGlobals())
afterAll(() => vi.unstubAllEnvs())

const time = '2026-12-24T15:01:00.000001+00:00'
const preview = { id: 'latest', updated_at: time }
const marker = {
  conversation_id: 'room', last_read_at: null,
  conversation: { updated_at: time, messages: [preview] },
}
const room: Conversation = {
  id: 'room', type: ConversationType.DIRECT, participantIds: ['viewer', 'peer'],
  name: null, avatar: null, lastReadAt: null, unreadCount: 0,
  createdAt: new Date(time), updatedAt: new Date(time),
  lastMessage: { id: 'latest', senderId: 'peer', content: 'Hello', createdAt: new Date(time), updatedAt: time },
}

function respond(body: unknown, status = 200) {
  const request = vi.fn<(url: string) => Promise<Response>>().mockResolvedValue(Response.json(body, { status }))
  vi.stubGlobal('fetch', request)
  return request
}

it('compares the same visible page without requesting content, media, or participant lists', async () => {
  const request = respond([marker])
  expect(await inboxMatches('viewer', [room])).toBe(true)
  expect(request).toHaveBeenCalledOnce()
  const url = new URL(request.mock.calls[0][0])
  expect(url.pathname).toBe('/rest/v1/conversation_participants')
  expect(Object.fromEntries(url.searchParams)).toEqual({
    select: 'conversation_id,last_read_at,conversation:conversations!inner(' +
      'removed:conversation_clears(),updated_at,messages(id,updated_at))',
    user_id: 'eq.viewer',
    'conversation.removed.hidden': 'eq.true',
    'conversation.removed': 'is.null',
    order: 'conversation(updated_at).desc',
    limit: '100',
    'conversation.messages.is_deleted': 'eq.false',
    'conversation.messages.order': 'created_at.desc',
    'conversation.messages.limit': '1',
  })
})

it('matches rooms by id, including empty conversations and local read receipts', async () => {
  const empty = { ...room, id: 'new', lastMessage: null, lastReadAt: new Date(time) }
  respond([{
    conversation_id: 'new', last_read_at: time, conversation: { updated_at: time, messages: [] },
  }, marker])
  expect(await inboxMatches('viewer', [room, empty])).toBe(true)
})

it.each([
  ['membership removal', []],
  ['membership added', [marker, { ...marker, conversation_id: 'new' }]],
  ['membership replaced', [{ ...marker, conversation_id: 'new' }]],
  ['read receipt', [{ ...marker, last_read_at: time }]],
  ['room update', [{ ...marker, conversation: { ...marker.conversation, updated_at: '2026-12-25' } }]],
  ['insert', [{ ...marker, conversation: { updated_at: time, messages: [{ ...preview, id: 'new' }] } }]],
  ['deletion', [{ ...marker, conversation: { updated_at: time, messages: [] } }]],
  ['edit within a millisecond', [{ ...marker, conversation: {
    updated_at: time, messages: [{ ...preview, updated_at: '2026-12-24T15:01:00.000002+00:00' }],
  } }]],
])('detects a change after the initial read — %s', async (_, rows) => {
  respond(rows)
  expect(await inboxMatches('viewer', [room])).toBe(false)
})

it('distinguishes an empty inbox from a failed read', async () => {
  respond([])
  expect(await inboxMatches('viewer', [])).toBe(true)
  respond({ message: 'Denied' }, 403)
  expect(await inboxMatches('viewer', [])).toBe(false)
})
