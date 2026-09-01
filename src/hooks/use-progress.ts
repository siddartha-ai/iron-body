'use client';

import { useScrollStore } from '@/stores/scroll-store';
import type { Normalized } from '@/types';

/**
 * useProgress (architecture §11 hooks; §2).
 *
 * React-friendly read of the damped global playhead for DOM UI (progress cue,
 * typography reveals, chapter labels). This SUBSCRIBES, so it re-renders the
 * consuming component on change — fine for lightweight DOM overlays, never for
 * the 3D systems (those read the world ref in useFrame instead).
 */
export function useProgress(): Normalized {
  return useScrollStore((s) => s.progress);
}

/** The active chapter's local progress (0..1), for per-chapter DOM reveals. */
export function useChapterProgress(): Normalized {
  return useScrollStore((s) => s.chapterLocalProgress);
}
