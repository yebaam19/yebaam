import type { CreateMessageDto, Message } from '../types'
import { jsonRequest } from './chatJsonRequest'

async function sendMessage(messageData: CreateMessageDto): Promise<Message | null> {
  const { conversationId, content, media, replyToId } = messageData
  const payload = await jsonRequest<{ data: Message }>(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content, media, replyToId }),
  })
  if (!payload?.data?.id) return null
  return { ...payload.data, conversationId } as Message
}

async function markAsRead(conversationId: string): Promise<void> {
  try {
    await jsonRequest<{ success: true }>(`/api/conversations/${conversationId}/read`, {
      method: 'POST',
    })
  } catch (err) {
    console.warn('[useChatSocket] markAsRead failed', err)
  }
}

// Inbox channels cover all joined conversations for the lifetime of the view.
async function keepSubscription(conversationId: string) {
  void conversationId
}

export const chatActions = {
  chatSocket: null,
  joinConversation: keepSubscription,
  leaveConversation: keepSubscription,
  sendMessage,
  markAsRead,
}
