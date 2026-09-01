import type { Chapter, ChapterId, Storyboard } from '@/story/schema';
import type { Normalized } from '@/types';
import { arrivalChapter } from '@/story/chapters/arrival';
import { disciplineChapter } from '@/story/chapters/discipline';
import { transformationChapter } from '@/story/chapters/transformation';
import { legacyChapter } from '@/story/chapters/legacy';
import { decisionChapter } from '@/story/chapters/decision';
import { applyGoalToStoryboard, type CoachingGoal } from '@/story/goals';

/**
 * Storyboard composition (roadmap §M2 — "Full storyboard: five chapter ranges";
 * architecture §3 — chapters own contiguous [start,end] global ranges).
 *
 * This module is the SINGLE PLACE where the five chapters are assembled into the
 * global timeline and where their ranges are assigned. Doing range assignment
 * HERE (rather than inside each chapter file) is what lets the LOCKED M1
 * `chapters/arrival.ts` stay byte-for-byte unchanged while it stops owning the
 * whole [0,1] track — exactly as that file's own comment anticipated ("later
 * chapters … will subdivide that range; this file does not change"). Each
 * chapter authors its keyframes in LOCAL 0..1 space, so remapping its global
 * range never touches its content.
 *
 * Ranges are contiguous and cover [0,1] with no gaps; the shared value at each
 * internal boundary is where the invisible transitions live (story/transitions).
 */

/** The five chapters in scroll order. */
const ORDER: readonly ChapterId[] = [
  'arrival',
  'discipline',
  'transformation',
  'legacy',
  'decision',
];

/** Source chapter data (authored in chapters/*; arrival.ts is LOCKED/M1). */
const SOURCE: Readonly<Record<ChapterId, Chapter>> = {
  arrival: arrivalChapter,
  discipline: disciplineChapter,
  transformation: transformationChapter,
  legacy: legacyChapter,
  decision: decisionChapter,
};

/**
 * Global progress ranges — the single source of truth for the timeline layout.
 * Contiguous by construction (each start equals the previous end). Pacing gives
 * the reveal (Arrival) room to breathe, the emotional core (Transformation) the
 * most track, and the close (Decision) a taut, deliberate final stretch.
 */
const RANGES: Readonly<Record<ChapterId, readonly [Normalized, Normalized]>> = {
  arrival: [0, 0.2],
  discipline: [0.2, 0.42],
  transformation: [0.42, 0.66],
  legacy: [0.66, 0.85],
  decision: [0.85, 1],
};

/**
 * The neutral shared SPINE: the five chapters with global ranges assigned. This
 * is the base every goal-conditioned variant is graded from (goals apply deltas
 * on top of this; they never re-author it).
 */
const SPINE_CHAPTERS: readonly Chapter[] = ORDER.map((id) => ({
  ...SOURCE[id],
  range: RANGES[id],
}));

/** The neutral storyboard (no goal selected yet). */
export const SPINE_STORYBOARD: Storyboard = { chapters: SPINE_CHAPTERS };

/**
 * Build the storyboard for a given goal. `null` → the neutral shared spine, so a
 * visitor who has not chosen sees the baseline film and picking a goal is a pure,
 * reversible re-grade of the SAME journey (variant deltas on a shared spine).
 * This is the exact seam Director.setStoryboard() was built for (see the M0
 * Director comment) and what StoryboardBinder calls when the goal changes.
 */
export function buildStoryboard(goal: CoachingGoal | null): Storyboard {
  return applyGoalToStoryboard(SPINE_STORYBOARD, goal);
}

/** Lightweight, UI-facing description of a chapter on the timeline. */
export interface ChapterMeta {
  readonly id: ChapterId;
  readonly label: string;
  readonly range: readonly [Normalized, Normalized];
  /** Ordinal 1..5 for display. */
  readonly index: number;
}

/**
 * Ordered chapter metadata for the wayfinding rail + chapter navigation. Derived
 * from the composed spine so the UI can never drift from the actual timeline.
 */
export const CHAPTER_SEQUENCE: readonly ChapterMeta[] = SPINE_CHAPTERS.map((c, i) => ({
  id: c.id,
  label: c.label,
  range: c.range,
  index: i + 1,
}));

/**
 * Internal boundary progresses (the shared seam values between adjacent
 * chapters). Used by the smoke test to prove C0 continuity, and available to any
 * transition-aware UI.
 */
export const INTERNAL_BOUNDARIES: readonly Normalized[] = SPINE_CHAPTERS.slice(1).map(
  (c) => c.range[0],
);

/**
 * Nudge just PAST a boundary so navigation lands INSIDE the target chapter.
 * A value sitting exactly on a shared boundary resolves to the EARLIER chapter
 * (resolveChapter returns the first containing range), so jumping to a chapter
 * uses start + ε (except the first chapter, which starts at 0).
 */
const BOUNDARY_EPSILON = 1e-3;

/** Global progress to scroll to in order to land at the start of a chapter. */
export function progressForChapter(id: ChapterId): Normalized {
  const [start] = RANGES[id];
  return start <= 0 ? 0 : start + BOUNDARY_EPSILON;
}
