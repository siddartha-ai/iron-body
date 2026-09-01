import type { Chapter, ChapterId, Storyboard } from '@/story/schema';
import { clamp, inverseLerp } from '@/lib/math';
import type { Normalized } from '@/types';

/**
 * Chapter resolution (architecture §3 — the Director "resolves current chapter
 * + local progress"). Pure functions over the storyboard; no rendering.
 */

export interface ChapterContext {
  readonly chapter: Chapter | null;
  readonly id: ChapterId | null;
  /** Progress within the resolved chapter, 0..1. */
  readonly localProgress: Normalized;
}

const EMPTY_CONTEXT: ChapterContext = {
  chapter: null,
  id: null,
  localProgress: 0,
};

/**
 * Given global progress 0..1, find the chapter whose [start, end] range
 * contains it and compute local progress within that range. Returns an empty
 * context for an empty storyboard (M0 default) so callers degrade gracefully.
 */
export function resolveChapter(storyboard: Storyboard, globalProgress: Normalized): ChapterContext {
  const g = clamp(globalProgress, 0, 1);
  const { chapters } = storyboard;
  if (chapters.length === 0) return EMPTY_CONTEXT;

  for (const chapter of chapters) {
    const [start, end] = chapter.range;
    if (g >= start && g <= end) {
      return {
        chapter,
        id: chapter.id,
        localProgress: clamp(inverseLerp(start, end, g), 0, 1),
      };
    }
  }

  // Past the final range (floating-point edge): clamp to the last chapter.
  const last = chapters[chapters.length - 1];
  if (last) {
    return { chapter: last, id: last.id, localProgress: 1 };
  }
  return EMPTY_CONTEXT;
}
