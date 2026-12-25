import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { create } from 'zustand'
import { useAuthStore } from '@/features/auth/store/auth.store'
import { inboxMatches } from '../lib/checkInbox'
import { retainInboxRealtime } from '../lib/inboxRealtime'
import { chatService } from '../services/chat.service'
import { useChatStore } from '../store/chat.store'
import { ConversationType, type Conversation } from '../types'
import { useChat } from './useChat'

const conversation: Conversation = {
  id: 'thread',
  participantIds: ['viewer', 'peer'],
  type: ConversationType.DIRECT,
  name: null,
  avatar: null,
  lastMessage: null,
  unreadCount: 0,
  lastReadAt: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
}

vi.mock('@/features/auth/store/auth.store', () => ({
  useAuthStore: create(() => ({ user: { id: 'viewer' } })),
}))
vi.mock('../services/chat.service', () => ({
  chatService: { getConversations: async () => [conversation] },
}))
vi.mock('../lib/checkInbox', () => ({ inboxMatches: vi.fn() }))
vi.mock('@/utils/supabase/realtime', () => ({
  subscribeToTable: vi.fn(() => ({})),
  unsubscribe: vi.fn(),
}))

it('shares one subscription per table between inbox surfaces', async () => {
  const header = renderHook(useChat)
  const sidebar = renderHook(useChat)
  await act(async () => {})
  const subscriptions = vi.mocked(subscribeToTable).mock.calls.map(([options]) => options)
  expect(subscriptions).toHaveLength(3)
  expect(subscriptions.find(s => s.table === 'conversation_clears')?.filter).toBe('user_id=eq.viewer')
  expect(subscriptions.find((s) => s.table === 'conversation_participants')?.filter).toBe('user_id=eq.viewer')
  const messages = subscriptions.find((s) => s.table === 'messages')!
  header.unmount()
  expect(unsubscribe).not.toHaveBeenCalled()
  for (const id of ['one', 'two']) {
    act(() =>
      messages.onChange({
        schema: 'public',
        table: 'messages',
        eventType: 'INSERT',
        old: {},
        new: { id, conversation_id: 'thread', sender_id: 'peer', content: id, created_at: '2026-11-01' },
      })
    )
  }
  expect(useChatStore.getState().conversations[0].unreadCount).toBe(2)
  sidebar.unmount()
  expect(unsubscribe).toHaveBeenCalledTimes(3)
})

it('discovers incoming memberships and restores the latest snapshot after a reconnect', async () => {
  vi.useFakeTimers()
  try {
    const load = vi.spyOn(chatService, 'getConversations')
    useChatStore.setState({ conversations: [conversation] })
    const mounted = renderHook(useChat)
    const currentBindings = () => vi.mocked(subscribeToTable).mock.calls.map(([options]) => options)
    const membership = currentBindings().findLast((s) => s.table === 'conversation_participants')!
    const second = { ...conversation, id: 'new-thread' }
    load.mockResolvedValue([conversation, second])
    act(() =>
      membership.onChange({
        schema: 'public',
        table: 'conversation_participants',
        eventType: 'INSERT',
        old: {},
        new: { conversation_id: second.id, user_id: 'viewer' },
      })
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(useChatStore.getState().conversations.map((c) => c.id)).toContain(second.id)
    const latest = currentBindings().findLast((s) => s.table === 'messages')!
    expect(latest.filter).toBe('conversation_id=in.(new-thread,thread)')
    const removed = { ...conversation, name: 'Updated during disconnect' }
    load.mockResolvedValue([removed])
    act(() => latest.onReplicationReady?.())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    expect(useChatStore.getState().conversations).toEqual([removed])
    expect(currentBindings().findLast((s) => s.table === 'messages')?.filter).toBe('conversation_id=in.(thread)')
    mounted.unmount()
    load.mockRestore()
  } finally {
    vi.useRealTimers()
  }
})

it('removes a cleared chat and its bubble, then restores the row on a new message', async () => {
  vi.useFakeTimers()
  const load = vi.spyOn(chatService, 'getConversations').mockResolvedValue([conversation])
  useChatStore.setState({
    conversations: [conversation],
    activeConversationId: conversation.id,
    openBubbles: [{ contactId: 'peer', contactName: 'Peer', contactAvatar: '', isOnline: false }],
  })
  const mounted = renderHook(useChat)
  try {
    const binding = vi.mocked(subscribeToTable).mock.calls.map(([o]) => o)
      .findLast(o => o.table === 'conversation_clears')!
    const event = (hidden: boolean, user = 'viewer') => binding.onChange({
      schema: 'public', table: 'conversation_clears', eventType: 'UPDATE', old: {},
      new: { conversation_id: conversation.id, user_id: user, cleared_at: '2026-12-12T12:00:00Z', hidden },
    })
    act(() => event(true, 'peer'))
    expect(mounted.result.current.conversations).toHaveLength(1)
    act(() => event(true))
    expect(useChatStore.getState()).toMatchObject({ conversations: [], openBubbles: [], activeConversationId: null })
    act(() => event(false))
    await act(async () => { await vi.advanceTimersByTimeAsync(300) })
    expect(mounted.result.current.conversations).toEqual([conversation])
    act(() => useChatStore.getState().applyClear(conversation.id, '2026-12-12T12:00:00Z'))
    expect(mounted.result.current.conversations).toHaveLength(1)
  } finally {
    mounted.unmount()
    load.mockRestore()
    vi.useRealTimers()
  }
})

describe('inbox startup', () => {
  const releases: (() => void)[] = []
  const join = (table: string) => {
    const binding = vi.mocked(subscribeToTable).mock.calls.findLast(([opts]) => opts.table === table)
    expect(binding).toBeDefined()
    binding?.[0].onReplicationReady?.()
  }
  const start = async () => {
    releases.push(retainInboxRealtime('viewer'))
    join('conversation_participants')
    join('conversation_clears')
    await vi.advanceTimersByTimeAsync(0)
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    useAuthStore.setState({ user: null })
    useAuthStore.setState(useAuthStore.getInitialState())
    vi.spyOn(chatService, 'getConversations').mockResolvedValue([conversation])
    vi.mocked(inboxMatches).mockResolvedValue(true)
  })

  afterEach(() => {
    for (const release of releases.splice(0)) release()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('waits for the first snapshot and every filter, then checks once across consumers', async () => {
    const initial = Promise.withResolvers<Conversation[]>()
    vi.mocked(chatService.getConversations).mockReturnValueOnce(initial.promise)
    await start()
    releases.push(retainInboxRealtime('viewer'))
    await vi.advanceTimersByTimeAsync(500)
    initial.resolve([conversation])
    await vi.advanceTimersByTimeAsync(500)
    expect(inboxMatches).not.toHaveBeenCalled()
    join('messages')
    await vi.advanceTimersByTimeAsync(4000)
    expect(inboxMatches).toHaveBeenCalledExactlyOnceWith('viewer', [conversation])
    expect(chatService.getConversations).toHaveBeenCalledOnce()
    join('messages')
    await vi.advanceTimersByTimeAsync(300)
    expect(chatService.getConversations).toHaveBeenCalledTimes(2)
  })

  it('checks an empty inbox without waiting for a message filter', async () => {
    vi.mocked(chatService.getConversations).mockResolvedValue([])
    await start()
    await vi.advanceTimersByTimeAsync(4000)
    expect(inboxMatches).toHaveBeenCalledExactlyOnceWith('viewer', [])
    expect(chatService.getConversations).toHaveBeenCalledOnce()
  })

  it('reloads once when the three interrupted channels return at different times', async () => {
    await start()
    join('messages')
    await vi.advanceTimersByTimeAsync(300)
    for (const [binding] of vi.mocked(subscribeToTable).mock.calls) binding.onReplicationInterrupted?.()
    join('conversation_clears')
    await vi.advanceTimersByTimeAsync(500)
    join('conversation_participants')
    await vi.advanceTimersByTimeAsync(500)
    expect(chatService.getConversations).toHaveBeenCalledOnce()
    join('messages')
    await vi.advanceTimersByTimeAsync(4000)
    expect(chatService.getConversations).toHaveBeenCalledTimes(2)
    expect(inboxMatches).toHaveBeenCalledOnce()
  })

  it.each(['changed', 'failed', 'stalled', 'offline'])('recovers a %s startup with one full read', async reason => {
    if (reason === 'offline') releases.push(retainInboxRealtime('viewer'))
    else await start()
    vi.mocked(chatService.getConversations).mockResolvedValue([{ ...conversation, name: 'Recovered' }])
    if (reason === 'failed') vi.mocked(inboxMatches).mockRejectedValueOnce(new Error('offline'))
    if (reason === 'changed') vi.mocked(inboxMatches).mockResolvedValueOnce(false)
    if (reason === 'changed' || reason === 'failed') join('messages')
    await vi.advanceTimersByTimeAsync(4000)
    expect(chatService.getConversations).toHaveBeenCalledTimes(2)
    expect(useChatStore.getState().conversations[0]?.name).toBe('Recovered')
  })

  it.each(['unmount', 'logout', 'reconnect'])('ignores a late check after %s', async reason => {
    const pending = Promise.withResolvers<boolean>()
    vi.mocked(inboxMatches).mockReturnValueOnce(pending.promise)
    await start()
    join('messages')
    expect(inboxMatches).toHaveBeenCalledOnce()
    if (reason === 'unmount') releases.pop()?.()
    if (reason === 'logout') useAuthStore.setState({ user: null })
    if (reason === 'reconnect') join('messages')
    await vi.advanceTimersByTimeAsync(300)
    pending.resolve(false)
    await vi.advanceTimersByTimeAsync(4000)
    expect(chatService.getConversations).toHaveBeenCalledTimes(reason === 'reconnect' ? 2 : 1)
  })
})
