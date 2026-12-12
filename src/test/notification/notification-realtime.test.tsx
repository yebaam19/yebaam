// @vitest-environment jsdom
import { renderHook, act } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';
import { useNotificationRealtime } from '@/features/notification/hooks/useNotificationRealtime';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';

vi.mock('@/features/auth/store/auth.store', () => ({ useAuthStore: create(() => ({ user: { id: 'viewer' } })) }));
vi.mock('@/features/notification/store/notification.store', () => ({ useNotificationStore: {
  setState: badge,
  getState: () => ({ notifications: [], unreadCount: 2, activeFilters: { filter: 'unread' }, fetchNotifications: refresh, startPolling, stopPolling }),
} }));
vi.mock('@/utils/supabase/realtime', () => ({ subscribeToTable: vi.fn(() => 'channel'), unsubscribe: vi.fn() }));
const { badge, refresh, startPolling, stopPolling } = vi.hoisted(() => ({ badge: vi.fn(), refresh: vi.fn(), startPolling: vi.fn(), stopPolling: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());
describe('notification realtime', () => {
  it('scopes subscriptions to the recipient and coalesces row bursts', () => {
    const { unmount } = renderHook(() => useNotificationRealtime());
    const options = vi.mocked(subscribeToTable).mock.calls[0][0];
    expect(options.filter).toBe('recipient_id=eq.viewer');
    expect(options.events).toEqual(['INSERT', 'UPDATE']);
    act(() => {
      options.onChange({} as never);
      options.onChange({} as never);
      vi.advanceTimersByTime(250);
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith({ filter: 'unread', page: 1, before: undefined }, true);
    unmount();
    expect(unsubscribe).toHaveBeenCalledWith('channel');
    expect(stopPolling).toHaveBeenCalled();
  });
  it('shows an unread insert immediately and reconciles after a reconnect', () => {
    const { unmount } = renderHook(() => useNotificationRealtime());
    const options = vi.mocked(subscribeToTable).mock.calls[0][0];
    const event = {
      eventType: 'INSERT' as const, schema: 'public', table: 'notifications', old: {},
      new: { id: 'n', recipient_id: 'viewer', is_read: false },
    };
    options.onReplicationReady?.();
    options.onChange(event);
    options.onChange(event);
    expect(badge).toHaveBeenCalledExactlyOnceWith({ unreadCount: 3 });
    expect(refresh).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(200));
    expect(refresh).toHaveBeenCalledTimes(1);
    options.onReplicationReady?.();
    act(() => vi.advanceTimersByTime(200));
    expect(refresh).toHaveBeenCalledTimes(2);
    unmount();
  });
  it('cancels queued refreshes and old subscriptions on sign-out', () => {
    const { unmount } = renderHook(() => useNotificationRealtime());
    act(() => {
      vi.mocked(subscribeToTable).mock.calls[0][0].onChange({} as never);
      useAuthStore.setState({ user: null });
    });
    act(() => vi.advanceTimersByTime(500));
    expect(refresh).not.toHaveBeenCalled();
    expect(unsubscribe).toHaveBeenCalled();
    unmount();
  });
});
