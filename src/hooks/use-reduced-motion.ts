'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/stores/app-store';

/**
 * useReducedMotion (architecture §9; accessibility — "reduced-motion
 * first-class").
 *
 * Syncs the OS `prefers-reduced-motion` setting into the app store so every
 * system can honor it from one place. Mounted once near the root. Returns the
 * current value for convenience. When true, the whole experience switches to the
 * calm variant: no camera breathing/drift, no parallax, instant (undamped)
 * scroll tracking, no cursor light.
 */
export function useReducedMotion(): boolean {
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const setReducedMotion = useAppStore((s) => s.setReducedMotion);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);

    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setReducedMotion]);

  return reducedMotion;
}
