import { NextRequest } from 'next/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/conversations/[id]/messages/route'
import { chatService } from './chat.service'

const mocks = vi.hoisted(() => ({
  from: vi.fn(), user: vi.fn(), membership: vi.fn(), select: vi.fn(),
  range: vi.fn(), limit: vi.fn(),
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
  mocks.membership.mockResolvedValue({ data: { conversation_id: 'room' } })
  const chain = {
    select: mocks.select, order: () => chain, eq: () => chain,
    range: mocks.range, limit: mocks.limit, maybeSingle: mocks.membership,
  }
  mocks.from.mockReturnValue(chain)
  mocks.select.mockReturnValue(chain)
  const data = [{ id: 'msg', conversation_id: 'room', content: 'ciphertext', is_deleted: true }]
  mocks.limit.mockResolvedValue({ data })
  mocks.range.mockResolvedValue({ data, count: 10_000 })
  vi.stubGlobal('fetch', (path: string) =>
    GET(new NextRequest(new URL(path, 'http://localhost')), { params: Promise.resolve({ id: 'room' }) }),
  )
})
afterEach(() => vi.unstubAllGlobals())

it('opens a thread by reading at most 50 messages without requesting its total', async () => {
  const result = await chatService.getRecentConversationMessages('room')
  expect(mocks.select.mock.lastCall?.[1]).toEqual({})
  expect(mocks.limit).toHaveBeenCalledWith(50)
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
  expect(mocks.limit).not.toHaveBeenCalled()
  expect(mocks.from).toHaveBeenCalledTimes(1)
})
