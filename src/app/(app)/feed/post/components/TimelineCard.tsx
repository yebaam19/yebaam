'use client';

import { memo, useEffect, useRef, useState } from 'react';
import type { Post } from '../interfaces/post.interfaces';
import PostCard from './PostCard';

// Only the same in-memory post can reuse its offscreen measurement on history return.
const measurements = new WeakMap<Post, { width: number; height: number; viewportHeight: number }>();
const listeners = new Map<Element, (entry: IntersectionObserverEntry) => void>();
let observer: IntersectionObserver | undefined;

function observe(element: Element, listener: (entry: IntersectionObserverEntry) => void) {
  observer ??= new IntersectionObserver(entries => {
    for (const entry of entries) listeners.get(entry.target)?.(entry);
  }, { rootMargin: '1000px 0px' });
  listeners.set(element, listener);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    listeners.delete(element);
    if (!listeners.size) {
      observer?.disconnect();
      observer = undefined;
    }
  };
}

interface Props {
  post: Post;
  lcpCandidate: boolean;
}

export const TimelineCard = memo(function TimelineCard({ post, lcpCandidate }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(() => {
    const saved = measurements.get(post);
    if (!saved || typeof window === 'undefined' || !window.IntersectionObserver) return null;
    return saved.width === window.innerWidth && saved.viewportHeight === window.innerHeight ? saved.height : null;
  });

  useEffect(() => {
    const node = container.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    return observe(node, entry => {
      if (entry.isIntersecting) {
        measurements.delete(post);
        setHeight(null);
        return;
      }
      // Keep active controls, drafts and dialogs mounted even far from the viewport.
      if (node.contains(document.activeElement) || node.querySelector('[data-keep-mounted], [aria-expanded="true"], [role="dialog"]')) return;
      const measured = entry.boundingClientRect.height;
      if (measured <= 0) return;
      measurements.set(post, { width: window.innerWidth, viewportHeight: window.innerHeight, height: measured });
      setHeight(measured);
    });
  }, [post]);

  return (
    <div
      ref={container}
      style={height === null ? undefined : { height }}
      tabIndex={height === null ? undefined : 0}
      onFocus={() => setHeight(null)}
    >
      {height === null && <PostCard post={post} lcpCandidate={lcpCandidate} />}
    </div>
  );
});
