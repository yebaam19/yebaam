import { useAuthStore } from '@/features/auth/store/auth.store';
import { chatService } from '../services/chat.service';
import { conversationCache } from './conversation-cache';
import { mergeMessages } from './messageRows';

type History = ReturnType<typeof chatService.getRecentConversationMessages>;
const pending = new Map<string, History>();

useAuthStore.subscribe((state, previous) => {
  if (state.user?.id !== previous.user?.id) pending.clear();
});

export function discardHistory(id: string) {
  pending.delete(id);
  conversationCache.setMessages(id, []);
}

export function loadRecentHistory(id: string): History {
  const existing = pending.get(id);
  if (existing) return existing;
  const request = chatService.getRecentConversationMessages(id).then(result => {
    if (pending.get(id) !== request) throw new Error('La sesión cambió');
    return result;
  }).finally(() => {
    if (pending.get(id) === request) pending.delete(id);
  });
  pending.set(id, request);
  return request;
}

// Only warm a cold thread the viewer actually pressed, never the whole inbox.
export function preloadHistory(id: string) {
  const viewer = useAuthStore.getState().user?.id;
  if (!viewer || !id || pending.has(id) || conversationCache.getMessages(id)) return;
  void loadRecentHistory(id).then(({ messages }) => {
    if (viewer === useAuthStore.getState().user?.id && !conversationCache.getMessages(id)) {
      conversationCache.setMessages(id, mergeMessages([], messages));
    }
  }).catch(() => {
    // The open thread handles errors and retries through its normal load.
  });
}
