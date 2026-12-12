'use client';

import { useEffect, useRef } from 'react';

let stopCurrent: (() => void) | undefined;

// Feed and Watch share playback ownership. Stories and the music player have their own lifecycle.
export function useFeedPlayback() {
  const release = useRef<() => void>(undefined);

  useEffect(() => () => release.current?.(), []);

  return (element: HTMLElement, stop: () => void) => {
    if (document.hidden) {
      stop();
      return;
    }
    release.current?.();
    stopCurrent?.();
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      if (!entries.at(-1)?.isIntersecting && !document.fullscreenElement) deactivate();
    });
    function onVisibility() {
      if (document.hidden) deactivate();
    }
    function cleanup() {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      if (stopCurrent === deactivate) stopCurrent = undefined;
      release.current = undefined;
    }
    function deactivate() {
      if (stopCurrent !== deactivate) return;
      cleanup();
      stop();
    }
    stopCurrent = deactivate;
    release.current = cleanup;
    document.addEventListener('visibilitychange', onVisibility);
    observer?.observe(element);
  };
}
