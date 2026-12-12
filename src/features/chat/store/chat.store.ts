import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { Conversation, ConversationType } from '../types';
import { chatService } from '../services/chat.service';
import { conversationCache } from '../lib/conversation-cache';
import { discardHistory } from '../lib/recent-history';
import { reconcileInboxSnapshot } from '../lib/reconcileInboxSnapshot';
import { useAuthStore } from '@/features/auth/store/auth.store';

export interface OpenBubble {
  /** Unique tray key. For direct chats it's the peer user id; for groups it's the conversation id. */
  contactId: string;
  contactName: string;
  contactAvatar: string;
  isOnline: boolean;
  openRequest?: number;
  /** Explicit conversation id — set for group bubbles (no single peer to resolve from). */
  conversationId?: string;
  /** Defaults to direct when omitted. */
  type?: ConversationType;
}

const MAX_OPEN_BUBBLES = 3;

// Shared across all useChat() consumers (MessengerDropdown + open ChatBubbles)
// so concurrent initial mounts collapse into ONE /api/conversations request
// instead of firing the ~2s endpoint multiple times in parallel.
let loadConversationsInFlight: Promise<void> | null = null;
let lastLoadedAt = 0;
let lastLoadedFor: string | null = null;
let inboxGeneration = 0;
const clearedThrough = new Map<string, number>();
const INBOX_FRESH_MS = 15_000;

interface ChatState {
  lastClear: { id: string } | null;
  applyClear: (id: string, clearedAt: string) => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  isLoadingConversations: boolean;
  loadConversations: (force?: boolean, reconcile?: boolean) => Promise<void>;
  setActiveConversation: (conversationId: string | null) => void;
  updateConversation: (conversation: Conversation) => void;
  addConversation: (conversation: Conversation) => void;

  getTotalUnreadCount: () => number;
  resetUnreadCount: (conversationId: string, lastReadAt?: string) => void;
  incrementUnreadCount: (conversationId: string) => void;

  openBubbles: OpenBubble[];
  openBubble: (contact: OpenBubble) => void;
  closeBubble: (contactId: string) => void;
}

export const useChatStore = create<ChatState>()(
  devtools(
    (set, get) => ({
      lastClear: null,
      applyClear: (id, clearedAt) => {
        const cutoff = Date.parse(clearedAt);
        if (!Number.isFinite(cutoff) || cutoff <= (clearedThrough.get(id) ?? 0)) return;
        clearedThrough.set(id, cutoff);
        discardHistory(id);
        // An inbox snapshot started before the clear must not resurrect the row.
        inboxGeneration++;
        loadConversationsInFlight = null;
        lastLoadedAt = 0;
        set(state => {
          const room = state.conversations.find(item => item.id === id);
          const peer = room?.type === ConversationType.DIRECT
            ? room.participantIds.find(user => user !== useAuthStore.getState().user?.id)
            : undefined;
          return {
            lastClear: { id },
            isLoadingConversations: false,
            activeConversationId: state.activeConversationId === id ? null : state.activeConversationId,
            conversations: state.conversations.filter(item => item.id !== id),
            openBubbles: state.openBubbles.filter(bubble =>
              bubble.conversationId !== id && bubble.contactId !== id && bubble.contactId !== peer &&
              conversationCache.getConvId(bubble.contactId) !== id),
          };
        });
      },
      conversations: [],
      activeConversationId: null,
      isLoadingConversations: false,
      loadConversations: async (force = false, reconcile = false) => {
        const userId = useAuthStore.getState().user?.id;
        if (!userId) return;
        if (loadConversationsInFlight) {
          if (!reconcile) return loadConversationsInFlight;
          // A membership INSERT or joined filter can be newer than the HTTP
          // snapshot already in flight. Read again after it settles.
          await loadConversationsInFlight;
          if (useAuthStore.getState().user?.id !== userId) return;
          if (loadConversationsInFlight) return loadConversationsInFlight;
        }
        if (!force && lastLoadedFor === userId && Date.now() - lastLoadedAt < INBOX_FRESH_MS) return;
        const generation = inboxGeneration;
        const request = (async () => {
          set({ isLoadingConversations: get().conversations.length === 0 });
          try {
            const before = get().conversations;
            const fetched = await chatService.getConversations();
            if (generation !== inboxGeneration) return;
            const conversations = reconcile ? reconcileInboxSnapshot(fetched, get().conversations, before) : fetched;
            for (const conv of conversations) {
              if (conv.type !== ConversationType.DIRECT) continue;
              const peerId = conv.participantIds?.find((id) => id !== userId);
              if (peerId) conversationCache.setConvId(peerId, conv.id);
            }
            conversations.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
            lastLoadedFor = userId;
            lastLoadedAt = Date.now();
            set({ conversations, isLoadingConversations: false });
          } catch (error) {
            if (generation !== inboxGeneration) return;
            console.error('[CHAT STORE] Error loading conversations:', error);
            set({ isLoadingConversations: false });
          }
        })();
        loadConversationsInFlight = request;
        try { await request; }
        finally { if (loadConversationsInFlight === request) loadConversationsInFlight = null; }
      },
      setActiveConversation: (conversationId) => {
        set({ activeConversationId: conversationId });
      },
      updateConversation: (updatedConversation) => {
        set((state) => {
          const updatedConversations = state.conversations.map((conv) =>
            conv.id === updatedConversation.id ? updatedConversation : conv
          );
          
          // Re-ordenar
          updatedConversations.sort((a, b) => 
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
          
          return { conversations: updatedConversations };
        });
      },

      addConversation: (newConversation) => {
        set((state) => {
          const exists = state.conversations.some(c => c.id === newConversation.id);
          if (exists) {
        
            return state; 
          }
          
          const updatedConversations = [newConversation, ...state.conversations];
          
          // Ordenar
          updatedConversations.sort((a, b) => 
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
          
          return { conversations: updatedConversations };
        });
      },
      getTotalUnreadCount: () => {
        const { conversations } = get();
        return conversations.reduce((total, conv) => total + conv.unreadCount, 0);
      },
      resetUnreadCount: (conversationId, lastReadAt) => {
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === conversationId ? { ...conv, unreadCount: 0, lastReadAt: lastReadAt ? new Date(lastReadAt) : conv.lastReadAt } : conv
          ),
        }));
      },
      incrementUnreadCount: (conversationId) => {
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === conversationId
              ? { ...conv, unreadCount: conv.unreadCount + 1 }
              : conv
          ),
        }));
      },

      openBubbles: [],
      openBubble: (contact) => {
        set((state) => {
          const existing = state.openBubbles.find((b) => b.contactId === contact.contactId);
          if (existing) {
            return {
              openBubbles: [
                ...state.openBubbles.filter((b) => b.contactId !== contact.contactId),
                { ...existing, ...contact, openRequest: (existing.openRequest ?? 0) + 1 },
              ],
            };
          }
          const next =
            state.openBubbles.length >= MAX_OPEN_BUBBLES
              ? [...state.openBubbles.slice(1), contact]
              : [...state.openBubbles, contact];
          return { openBubbles: next };
        });
      },
      closeBubble: (contactId) => {
        set((state) => ({
          openBubbles: state.openBubbles.filter((b) => b.contactId !== contactId),
        }));
      },
    }),
    { name: 'ChatStore' }
  )
);

useAuthStore.subscribe((state, previous) => {
  if (state.user?.id === previous.user?.id) return;
  inboxGeneration++;
  lastLoadedAt = 0;
  lastLoadedFor = null;
  loadConversationsInFlight = null;
  clearedThrough.clear();
  useChatStore.setState({ lastClear: null, conversations: [], openBubbles: [], activeConversationId: null, isLoadingConversations: false });
});
