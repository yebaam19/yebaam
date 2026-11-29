import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { EVIDENCE_UNAVAILABLE, validateBadgeEvidence } from './evidence.server'

const id = '44444444-4444-4444-8444-444444444444'
const image = { meta: { uploadedBy: 'persona', source: 'badge-evidence' }, requireSignedURLs: true }
const fetchImage = vi.fn()

beforeEach(() => {
  vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'demo')
  vi.stubEnv('CLOUDFLARE_API_TOKEN', 'demo')
  vi.stubGlobal('fetch', fetchImage.mockReset())
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('retains valid evidence across a transient lookup error', async () => {
  fetchImage.mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(Response.json({ success: true, result: image }))
  expect(await validateBadgeEvidence([id], 'persona')).toEqual(EVIDENCE_UNAVAILABLE)
  expect(await validateBadgeEvidence([id], 'persona')).toBeNull()
})

it('accepts existing signed uploads from the verified owner without a source tag', async () => {
  fetchImage.mockResolvedValueOnce(Response.json({ success: true, result: { ...image, meta: { uploadedBy: 'persona' } } }))
  expect(await validateBadgeEvidence([id], 'persona')).toBeNull()
})

it('requires valid distinct ids and rejects public, foreign or differently scoped images', async () => {
  for (const ids of [['invalid'], [id, id], {}]) expect(await validateBadgeEvidence(ids, 'persona')).toBeTruthy()
  expect(fetchImage).not.toHaveBeenCalled()
  for (const record of [
    { ...image, requireSignedURLs: false },
    { ...image, meta: { uploadedBy: 'otra' } },
    { ...image, meta: { uploadedBy: 'persona', source: 'anon-chat' } },
  ]) {
    fetchImage.mockResolvedValueOnce(Response.json({ success: true, result: record }))
    expect(await validateBadgeEvidence([id], 'persona')).toBeTruthy()
  }
})

it('treats an unfinished upload as retryable before its metadata is available', async () => {
  fetchImage.mockResolvedValueOnce(Response.json({ success: true, result: { draft: true } }))
  expect(await validateBadgeEvidence([id], 'persona')).toBe(EVIDENCE_UNAVAILABLE)
})
