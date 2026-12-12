'use client';

import { useLayoutEffect } from 'react';
import { useAuthStore } from '@/features/auth/store/auth.store';
import type { TimelineSeed } from './useTimelinePosts';

// A history return can reuse the same server page. A new visit must start at the top.
const positions = new WeakMap<TimelineSeed, number>();

export function useTimelineScroll(page?: TimelineSeed) {
  useLayoutEffect(() => {
    if (!page || page.viewerId !== useAuthStore.getState().user?.id) return;
    const position = positions.get(page);
    const remember = () => positions.set(page, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    const frame = requestAnimationFrame(() => {
      if (position && !window.scrollY && page.viewerId === useAuthStore.getState().user?.id) {
        window.scrollTo({ top: position, behavior: 'instant' });
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', remember);
    };
  }, [page]);
}
