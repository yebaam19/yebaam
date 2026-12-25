import type { Dispatch, SetStateAction } from 'react';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';
import { fetchDecryptedContent, isEncryptedContent } from './messageCipher';
import { listenForMessageInserts } from './messageInserts';
import { mergeMessages, rowToMessage, type DbMessageRow } from './messageRows';
import { loadRecentHistory } from './recent-history';
import type { ChatMessage } from '../types';

export function watchThread(id: string, setMessages: Dispatch<SetStateAction<ChatMessage[]>>) {
  const viewer = useAuthStore.getState().user?.id;
  if (!viewer) return () => {};
  let active = true;
  let connected = false;
  const isCurrent = () => active && useAuthStore.getState().user?.id === viewer;

  function apply(row: DbMessageRow) {
    if (!isCurrent()) return;
    const incoming = rowToMessage(row);
    setMessages(previous => mergeMessages(previous, [incoming], true));
  }

  function catchUp(reconnected: boolean) {
    if (!reconnected || !isCurrent()) return;
    void loadRecentHistory(id).then(({ messages }) => {
      if (isCurrent()) setMessages(previous => mergeMessages(previous, messages));
    }).catch(() => { /* Keep the visible thread if the network is still down. */ });
  }

  const updates = subscribeToTable<DbMessageRow>({
    channel: `chat:conv:${id}`,
    table: 'messages',
    waitForSession: true,
    filter: `conversation_id=eq.${id}`,
    events: ['UPDATE'],
    onReplicationReady() {
      // The opener already requests history on first mount. Catch up after a reconnect.
      catchUp(connected);
      connected = true;
    },
    onChange(payload) {
      if (!isCurrent() || !payload.new.id || payload.new.conversation_id !== id) return;
      const row = payload.new as DbMessageRow;
      if (!isEncryptedContent(row.content)) {
        apply(row);
        return;
      }
      void fetchDecryptedContent(id, row.id).then(content => {
        if (content !== null) apply({ ...row, content });
      });
    },
  });
  const inserts = listenForMessageInserts(viewer, apply, catchUp);
  inserts.setConversations([id]);

  return () => {
    active = false;
    inserts.stop();
    unsubscribe(updates);
  };
}
