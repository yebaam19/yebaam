import { beforeEach, expect, it, vi } from 'vitest'
import { disconnectRealtime, subscribeToTable, unsubscribe } from './realtime'

const client = vi.hoisted(() => ({
  channel: vi.fn(), subscribe: vi.fn(), on: vi.fn(), removeChannel: vi.fn(), removeAllChannels: vi.fn(),
  realtime: { setAuth: vi.fn() },
}))
vi.mock('./client', () => ({ createClient: () => client }))
beforeEach(() => vi.clearAllMocks())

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

it('reports interrupted replication to the affected session-bound listener', async () => {
  client.channel.mockReturnValue(client)
  client.realtime.setAuth.mockResolvedValueOnce(undefined)
  const interrupted = vi.fn()
  subscribeToTable({
    channel: 'inbox', table: 'messages', waitForSession: true,
    onChange: vi.fn(), onReplicationInterrupted: interrupted,
  })
  await Promise.resolve()
  const onStatus = client.subscribe.mock.calls[0][0]
  onStatus('SUBSCRIBED')
  onStatus('CLOSED')
  expect(interrupted).not.toHaveBeenCalled()
  onStatus('CHANNEL_ERROR')
  onStatus('TIMED_OUT')
  expect(interrupted).toHaveBeenCalledTimes(2)
  const system = client.on.mock.calls.find(([kind]) => kind === 'system')![2]
  system({ status: 'error', extension: 'postgres_changes' })
  expect(interrupted).toHaveBeenCalledTimes(3)
})

function privateChannel(name: string) {
  const binding = { on: vi.fn(), subscribe: vi.fn() }
  client.channel.mockReturnValueOnce(binding)
  const handle = subscribeToTable({ table: 'messages', channel: name, waitForSession: true, onChange: vi.fn() })
  return { handle, subscribe: binding.subscribe }
}

it('resolves the current session once per group and skips cancelled subscriptions', async () => {
  const auth = Promise.withResolvers<void>()
  client.realtime.setAuth.mockReturnValueOnce(auth.promise)
  const remaining = privateChannel('inbox')
  const closed = privateChannel('thread')
  expect(client.realtime.setAuth).toHaveBeenCalledOnce()
  expect(remaining.subscribe).not.toHaveBeenCalled()
  unsubscribe(closed.handle)
  auth.resolve()
  await auth.promise
  expect(remaining.subscribe).toHaveBeenCalledOnce()
  expect(closed.subscribe).not.toHaveBeenCalled()
  expect(client.removeChannel).toHaveBeenCalledWith(closed.handle)
})

it('never joins an old channel if sign-out happens before authentication resolves', async () => {
  const old = Promise.withResolvers<void>()
  const next = Promise.withResolvers<void>()
  client.realtime.setAuth.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise)
  const previous = privateChannel('previous')
  await disconnectRealtime()
  const current = privateChannel('current')
  old.resolve()
  await old.promise
  expect(previous.subscribe).not.toHaveBeenCalled()
  expect(current.subscribe).not.toHaveBeenCalled()
  next.resolve()
  await next.promise
  expect(current.subscribe).toHaveBeenCalledOnce()
})

it('removes unjoined channels after a rejected session lookup and accepts a later mount', async () => {
  client.realtime.setAuth.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValueOnce(undefined)
  const previous = privateChannel('unavailable')
  await Promise.resolve()
  expect(previous.subscribe).not.toHaveBeenCalled()
  expect(client.removeChannel).toHaveBeenCalledWith(previous.handle)
  const next = privateChannel('next')
  await Promise.resolve()
  expect(next.subscribe).toHaveBeenCalledOnce()
})
