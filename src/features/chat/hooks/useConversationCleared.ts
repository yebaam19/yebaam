import { useEffect, useEffectEvent } from 'react';
import { useChatStore } from '../store/chat.store';

export function useConversationCleared(id: string | null, close: () => void) {
  const onClear = useEffectEvent(close);
  useEffect(() => {
    if (!id) return;
    return useChatStore.subscribe((state, previous) => {
      if (state.lastClear !== previous.lastClear && state.lastClear?.id === id) onClear();
    });
  }, [id]);
}
