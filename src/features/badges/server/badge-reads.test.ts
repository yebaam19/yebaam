import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getPublicBadgeBySlug, listPublicBadgeCatalog } from './catalog.server'
import { withdrawBadgeRequest } from '../actions/requests.actions'
import { aggregateBadgeCounts } from '@/features/admin/server/badges/badge-counts.server'

const db = vi.hoisted(() => ({ from: vi.fn(), getUser: vi.fn() }))
vi.mock('@/utils/supabase/server', () => ({
  getServerClient: async () => ({ from: db.from, auth: { getUser: db.getUser } }),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

function response(data: unknown, error: unknown = null) {
  const result = Promise.resolve({ data, error })
  return Object.assign(result, Object.fromEntries(
    ['select', 'is', 'eq', 'in', 'order', 'maybeSingle', 'update'].map((op) => [op, vi.fn(() => result)]),
  ))
}

const badge = { id: 'demo', slug: 'ejemplo', name: 'Ejemplo', slot: 'insignia' }
beforeEach(() => {
  db.from.mockReset()
  db.getUser.mockResolvedValue({ data: { user: { id: 'persona' } } })
})

describe('badge reads', () => {
  it('distinguishes unavailable definitions from absent ones', async () => {
    db.from.mockReturnValueOnce(response(null, { code: '503' }))
    await expect(getPublicBadgeBySlug('ejemplo')).rejects.toThrow()
    db.from.mockReturnValueOnce(response([]))
    await expect(getPublicBadgeBySlug('ejemplo')).resolves.toBeNull()
  })

  it('uses the same aggregate for list and detail beyond the row cap', async () => {
    const totals = response([{ id: 'demo', grants: [{ count: 1807 }] }])
    for (let i = 0; i < 2; i++) db.from.mockReturnValueOnce(response([badge])).mockReturnValueOnce(totals)
    expect((await listPublicBadgeCatalog())[0].grantCount).toBe(1807)
    expect((await getPublicBadgeBySlug('ejemplo'))?.grantCount).toBe(1807)
    expect(totals.eq).toHaveBeenCalledWith('grants.is_hidden', false)
    expect(totals.eq).toHaveBeenCalledWith('grants.acceptance_status', 'accepted')
    expect(totals.is).toHaveBeenCalledWith('grants.revoked_at', null)
  })

  it('keeps the definition when its count is unavailable and preserves a verified zero', async () => {
    db.from.mockReturnValueOnce(response([badge])).mockReturnValueOnce(response(null, { code: '503' }))
    expect(await getPublicBadgeBySlug('ejemplo')).toMatchObject({ slug: 'ejemplo', grantCount: null })
    db.from.mockReturnValueOnce(response([badge])).mockReturnValueOnce(response([{ id: 'demo', grants: [{ count: 0 }] }]))
    expect((await getPublicBadgeBySlug('ejemplo'))?.grantCount).toBe(0)
  })

  it('keeps active administrative grants and pending requests distinct', async () => {
    const totals = response([{ id: 'demo', grants: [{ count: 2100 }], requests: [{ count: 4 }] }])
    db.from.mockReturnValueOnce(totals)
    expect(await aggregateBadgeCounts(['demo'])).toEqual({ demo: { grants: 2100, requests: 4 } })
    expect(totals.eq).toHaveBeenCalledWith('requests.status', 'pending')
    expect(totals.is).toHaveBeenCalledWith('grants.revoked_at', null)
  })

  it('only reports a withdrawal for the caller’s pending row returned by the write', async () => {
    const miss = response(null)
    db.from.mockReturnValueOnce(miss).mockReturnValueOnce(response({ id: 'req', badge: { slug: 'ejemplo' } }))
    expect((await withdrawBadgeRequest('req')).ok).toBe(false)
    expect(miss.eq).toHaveBeenCalledWith('user_id', 'persona')
    expect(miss.eq).toHaveBeenCalledWith('status', 'pending')
    expect((await withdrawBadgeRequest('req')).ok).toBe(true)
  })
})
