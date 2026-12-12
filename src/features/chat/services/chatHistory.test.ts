import { NextRequest } from 'next/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/conversations/[id]/messages/route'
import { chatService } from './chat.service'

const mocks = vi.hoisted(() => ({
  from: vi.fn(), user: vi.fn(), membership: vi.fn(), select: vi.fn(),
  range: vi.fn(), limit: vi.fn(), eq: vi.fn(),
}))
vi.mock('@/utils/supabase/server', () => ({
  getServerAccessToken: async () => 'token',
  getServerClient: async () => ({ from: mocks.from, auth: { getUser: mocks.user } }),
}))
vi.mock('@/lib/server/chat-crypto', () => ({
  decryptChatContent: () => 'clear text',
}))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.user.mockResolvedValue({ data: { user: { id: 'viewer' } } })
  const chain = {
    select: mocks.select, order: () => chain, eq: mocks.eq,
    range: mocks.range, limit: mocks.limit, maybeSingle: mocks.membership,
  }
  mocks.from.mockReturnValue(chain)
  mocks.select.mockReturnValue(chain)
  const data = [{ id: 'msg', conversation_id: 'room', content: 'ciphertext', is_deleted: true }]
  mocks.eq.mockReturnValue(chain)
  mocks.limit.mockReturnValue(chain)
  mocks.membership.mockResolvedValue({ data: { messages: data } })
  mocks.range.mockResolvedValue({ data, count: 10_000 })
  vi.stubGlobal('fetch', (path: string) =>
    GET(new NextRequest(new URL(path, 'http://localhost')), { params: Promise.resolve({ id: 'room' }) }),
  )
})
afterEach(() => vi.unstubAllGlobals())

it('opens a thread by reading at most 50 messages without requesting its total', async () => {
  const result = await chatService.getRecentConversationMessages('room')
  expect(mocks.from).toHaveBeenCalledExactlyOnceWith('conversations')
  expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining('conversation_participants!inner'))
  expect(mocks.eq).toHaveBeenCalledWith('membership.user_id', 'viewer')
  expect(mocks.eq).toHaveBeenCalledWith('id', 'room')
  expect(mocks.limit).toHaveBeenCalledWith(50, { referencedTable: 'messages' })
  expect(mocks.range).not.toHaveBeenCalled()
  expect(result.messages).toEqual([expect.objectContaining({ content: 'clear text', isDeleted: true })])
})

it('keeps exact totals and offsets for the paginated contract', async () => {
  const result = await chatService.getConversationMessages('room', 10, 30)
  expect(mocks.select.mock.lastCall?.[1]).toEqual({ count: 'exact' })
  expect(mocks.range).toHaveBeenCalledWith(30, 39)
  expect(result).toMatchObject({ total: 10_000, offset: 30, limit: 10, hasMore: true })
})

it('requires membership before loading any recent message', async () => {
  mocks.membership.mockResolvedValue({ data: null })
  await expect(chatService.getRecentConversationMessages('room')).rejects.toThrow('Not a participant')
  expect(mocks.eq).toHaveBeenCalledWith('membership.user_id', 'viewer')
  expect(mocks.from).toHaveBeenCalledTimes(1)
})

it('keeps an empty room distinct from a missing membership', async () => {
  mocks.membership.mockResolvedValue({ data: { messages: [] } })
  await expect(chatService.getRecentConversationMessages('room')).resolves.toEqual({ messages: [] })
})
