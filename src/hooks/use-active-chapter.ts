'use client';

import { useScrollStore } from '@/stores/scroll-store';
import { CHAPTER_SEQUENCE, type ChapterMeta } from '@/story/compose';
import type { ChapterId } from '@/story/schema';

/**
 * useActiveChapter (roadmap §M2 — wayfinding "the visitor can always tell where
 * they are"; architecture §11 hooks).
 *
 * A DISCRETE read-model for the wayfinding rail: which chapter the playhead is in
 * right now, plus the ordered chapter metadata to render. It subscribes ONLY to
 * the active-chapter id — which flips a handful of times across the whole scroll,
 * at boundaries — so the rail re-renders on chapter changes, not per frame. The
 * continuous fill is driven separately by an rAF loop reading the store ref, so
 * nothing here touches React state 60×/sec (matches the ScrollCue/CTA pattern).
 */

/** Chapter metadata keyed by id (finite union → total, no undefined). */
const META_BY_ID: Readonly<Record<ChapterId, ChapterMeta>> = CHAPTER_SEQUENCE.reduce(
  (acc, meta) => {
    acc[meta.id] = meta;
    return acc;
  },
  {} as Record<ChapterId, ChapterMeta>,
);

export interface ActiveChapter {
  /** The five chapters in scroll order (for rendering the rail). */
  readonly sequence: readonly ChapterMeta[];
  /** The active chapter id, or null before the first sample. */
  readonly activeId: ChapterId | null;
  /** The active chapter's metadata, or null before the first sample. */
  readonly active: ChapterMeta | null;
}

export function useActiveChapter(): ActiveChapter {
  const activeId = useScrollStore((s) => s.activeChapter);
  return {
    sequence: CHAPTER_SEQUENCE,
    activeId,
    active: activeId ? META_BY_ID[activeId] : null,
  };
}
