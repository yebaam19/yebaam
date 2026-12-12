import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime'
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { create } from 'zustand'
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
    const { chatService } = await import('../services/chat.service')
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
  const { chatService } = await import('../services/chat.service')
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
