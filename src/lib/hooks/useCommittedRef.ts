'use client';

import { useLayoutEffect, useRef } from 'react';

/** Keep in-flight handlers isolated from renders that React may discard. */
export function useCommittedRef<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
