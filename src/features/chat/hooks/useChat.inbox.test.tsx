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

it('shares one message and one viewer receipt subscription between inbox surfaces', async () => {
  const header = renderHook(useChat)
  const sidebar = renderHook(useChat)
  await act(async () => {})
  const subscriptions = vi.mocked(subscribeToTable).mock.calls.map(([options]) => options)
  expect(subscriptions).toHaveLength(2)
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
  expect(unsubscribe).toHaveBeenCalledTimes(2)
})
