import { expect, it, vi } from 'vitest'
import { subscribeToTable } from './realtime'

const client = vi.hoisted(() => ({ channel: vi.fn(), subscribe: vi.fn(), on: vi.fn() }))
vi.mock('./client', () => ({ createClient: () => client }))

it('starts filtered replication in one channel and reconciles only when WAL delivery is ready', () => {
  client.channel.mockReturnValue(client)
  const ready = vi.fn()
  subscribeToTable({
    table: 'messages',
    channel: 'inbox',
    events: ['INSERT'],
    filter: ['conversation_id=in.(a,b)', 'conversation_id=in.(c)'],
    onChange: vi.fn(),
    onReplicationReady: ready,
  })
  const changes = client.on.mock.calls.filter(([type]) => type === 'postgres_changes')
  expect(changes.map(([, binding]) => binding.filter)).toEqual(['conversation_id=in.(a,b)', 'conversation_id=in.(c)'])
  expect(client.subscribe).toHaveBeenCalledTimes(1)
  expect(ready).not.toHaveBeenCalled()
  const system = client.on.mock.calls.find(([type]) => type === 'system')![2]
  system({ status: 'ok', extension: 'presence' })
  system({ status: 'error', extension: 'postgres_changes' })
  expect(ready).not.toHaveBeenCalled()
  system({ status: 'ok', extension: 'postgres_changes' })
  expect(ready).toHaveBeenCalledTimes(1)
})
