import { useEffect, useEffectEvent } from 'react';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';
import type { DbCallSessionRow } from '../types';

export function useIncomingCalls(
  userId: string | null,
  receive: (row: DbCallSessionRow) => Promise<void>,
  disconnect: () => void,
) {
  const onIncoming = useEffectEvent(receive);
  const onDisconnect = useEffectEvent(disconnect);
  useEffect(() => {
    if (!userId) return;
    const channel = subscribeToTable<DbCallSessionRow>({
      channel: `calls:incoming:${userId}`,
      table: 'call_sessions',
      filter: `callee_id=eq.${userId}`,
      events: ['INSERT'],
      onChange: payload => void onIncoming(payload.new as DbCallSessionRow),
    });
    return () => {
      unsubscribe(channel);
      onDisconnect();
    };
  }, [userId]);
}
