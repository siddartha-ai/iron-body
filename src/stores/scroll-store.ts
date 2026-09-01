import { create } from 'zustand';
import type { ChapterId } from '@/story/schema';
import type { Normalized, ScrollDirection } from '@/types';

/**
 * useScrollStore (architecture §2).
 *
 * Holds the two-value scroll model:
 *  - `targetProgress` — set immediately from Lenis (accurate, responsive).
 *  - `progress` — chases target with damping inside useFrame (the "weight").
 *
 * Plus derived chapter context. NOTE: high-frequency consumers (Three systems)
 * read these via refs in useFrame, not by subscribing, to stay off React's
 * render path. The store is the source of truth and the bridge for React UI.
 */
export interface ScrollState {
  /** Damped, displayed progress 0..1 (the playhead). */
  progress: Normalized;
  /** Immediate target progress 0..1 from Lenis. */
  targetProgress: Normalized;
  /** Which chapter the playhead is currently within (null until authored). */
  activeChapter: ChapterId | null;
  /** Progress within the active chapter, 0..1. */
  chapterLocalProgress: Normalized;
  /** Travel direction. */
  direction: ScrollDirection;
  /** Signed scroll velocity (progress units / second). */
  velocity: number;

  setTargetProgress: (target: Normalized) => void;
  setProgress: (progress: Normalized) => void;
  setChapterContext: (chapter: ChapterId | null, local: Normalized) => void;
  setDirection: (direction: ScrollDirection) => void;
  setVelocity: (velocity: number) => void;
}

export const useScrollStore = create<ScrollState>((set) => ({
  progress: 0,
  targetProgress: 0,
  activeChapter: null,
  chapterLocalProgress: 0,
  direction: 'idle',
  velocity: 0,

  setTargetProgress: (targetProgress) => set({ targetProgress }),
  setProgress: (progress) => set({ progress }),
  setChapterContext: (activeChapter, chapterLocalProgress) =>
    set({ activeChapter, chapterLocalProgress }),
  setDirection: (direction) => set({ direction }),
  setVelocity: (velocity) => set({ velocity }),
}));
