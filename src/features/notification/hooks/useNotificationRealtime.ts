'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';
import { useNotificationStore } from '../store/notification.store';

/** One subscription owned by the app bell; the full page shares its store. */
export function useNotificationRealtime() {
  const userId = useAuthStore(state => state.user?.id);
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const seen = new Set<string>();
    let active = true;
    let connected = false;
    const refresh = () => {
      timer = undefined;
      if (!active || useAuthStore.getState().user?.id !== userId) return;
      const store = useNotificationStore.getState();
      void store.fetchNotifications({ ...store.activeFilters, page: 1, before: undefined }, true);
    };
    const schedule = () => {
      if (active && timer === undefined) timer = setTimeout(refresh, 150);
    };
    const onVisible = () => { if (document.visibilityState === 'visible') schedule(); };
    const channel = subscribeToTable<{ id: string; recipient_id: string; is_read: boolean }>({
      channel: `notifications:${userId}`, table: 'notifications',
      filter: `recipient_id=eq.${userId}`, events: ['INSERT', 'UPDATE'],
      onReplicationReady() {
        if (connected) schedule();
        connected = true;
      },
      onChange({ eventType, new: row }) {
        if (!active || useAuthStore.getState().user?.id !== userId) return;
        if (eventType === 'INSERT' && row.recipient_id === userId && row.is_read === false && !seen.has(row.id)) {
          if (seen.size >= 100) seen.delete(seen.values().next().value!);
          seen.add(row.id);
          const store = useNotificationStore.getState();
          if (!store.notifications.some(item => item.id === row.id)) {
            useNotificationStore.setState({ unreadCount: store.unreadCount + 1 });
          }
        }
        schedule();
      },
    });
    useNotificationStore.getState().startPolling();
    window.addEventListener('online', schedule);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe(channel);
      useNotificationStore.getState().stopPolling();
      window.removeEventListener('online', schedule);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId]);
}
