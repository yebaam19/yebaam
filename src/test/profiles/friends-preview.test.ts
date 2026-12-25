import { beforeEach, describe, expect, it, vi } from 'vitest'
import { friendsService } from '@/features/friendships/services/friends.service'

const { from } = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock('@/utils/supabase/client', () => ({ supabase: { from } }))
vi.mock('@/utils/supabase/current-user', () => ({ getCurrentUserId: vi.fn() }))

const owner = '08040491-3b31-4137-a45e-96ce377489bd'
const rows = Array.from({ length: 8 }, (_, index) => ({
  id: String(index),
  requester_id: index % 2 ? owner : `contact-${index}`,
  recipient_id: index % 2 ? `contact-${index}` : owner,
}))
const limit = vi.fn((count: number) => ({ data: rows.slice(0, count) }))
const filter = vi.fn(() => ({ limit, data: rows }))
const status = vi.fn(() => ({ or: filter }))
const profiles = vi.fn((_column: string, ids: string[]) => ({
  data: ids.map((id) => ({ id, username: id })),
}))

describe('Profile friends preview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    from.mockImplementation((table: string) => {
      if (table === 'friendships') return { select: () => ({ eq: status }) }
      if (table === 'profiles') return { select: () => ({ in: profiles }) }
      throw new Error(`Unexpected table: ${table}`)
    })
  })

  it('bounds the preview before hydration and keeps the full list independent', async () => {
    const [preview, concurrent, full] = await Promise.all([
      friendsService.getFriendsPreview(owner),
      friendsService.getFriendsPreview(owner),
      friendsService.getFriendsOf(owner),
    ])
    expect(status).toHaveBeenCalledWith('status', 'accepted')
    expect(filter).toHaveBeenCalledWith(`requester_id.eq.${owner},recipient_id.eq.${owner}`)
    expect(limit).toHaveBeenCalledExactlyOnceWith(6)
    expect(profiles).toHaveBeenCalledTimes(2)
    expect(profiles).toHaveBeenCalledWith('id', preview.map((friend) => friend.friendId))
    expect(preview.map((friend) => friend.username)).toEqual(rows.slice(0, 6).map((row) => `contact-${row.id}`))
    expect(concurrent).toEqual(preview)
    expect(full.friends).toHaveLength(rows.length)

    await friendsService.getFriendsPreview(owner)
    expect(limit).toHaveBeenCalledTimes(2)
  })

  it('skips requests for invalid identifiers', async () => {
    expect(await friendsService.getFriendsPreview('invalid')).toEqual([])
    expect(from).not.toHaveBeenCalled()
  })
})
