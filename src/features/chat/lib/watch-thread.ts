import type { Dispatch, SetStateAction } from 'react';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';
import { fetchDecryptedContent, isEncryptedContent } from './messageCipher';
import { mergeMessages, rowToMessage, type DbMessageRow } from './messageRows';
import { loadRecentHistory } from './recent-history';
import type { ChatMessage } from '../types';

export function watchThread(id: string, setMessages: Dispatch<SetStateAction<ChatMessage[]>>) {
  let active = true;
  let connected = false;

  function apply(row: DbMessageRow) {
    if (!active) return;
    const incoming = rowToMessage(row);
    setMessages(previous => mergeMessages(previous, [incoming], true));
  }

  const channel = subscribeToTable<DbMessageRow>({
    channel: `chat:conv:${id}`,
    table: 'messages',
    filter: `conversation_id=eq.${id}`,
    events: ['INSERT', 'UPDATE'],
    onReplicationReady() {
      // The opener already requests history on first mount. Catch up after a reconnect.
      if (active && connected) {
        void loadRecentHistory(id).then(({ messages }) => {
          if (active) setMessages(previous => mergeMessages(previous, messages));
        }).catch(() => { /* Keep the visible thread if the network is still down. */ });
      }
      connected = true;
    },
    onChange(payload) {
      if (!active || !payload.new.id || payload.new.conversation_id !== id) return;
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

  return () => {
    active = false;
    unsubscribe(channel);
  };
}
