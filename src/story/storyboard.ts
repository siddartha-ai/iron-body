import type { Storyboard } from '@/story/schema';
import { SPINE_STORYBOARD } from '@/story/compose';

/**
 * THE film, as data (architecture §3, §11 `story/storyboard.ts`).
 *
 * The storyboard is the single declarative source the Director samples every
 * frame to produce the WorldState. It is authored, not computed: chapters live
 * in `src/story/chapters/` and are composed — with their global ranges assigned —
 * in `src/story/compose.ts`.
 *
 * M2 SCOPE: the full five-chapter timeline is now composed (Arrival → Discipline
 * → Transformation → Legacy → Decision) as the neutral shared SPINE. This module
 * re-exports that spine as `storyboard`, the DEFAULT the WorldProvider hands the
 * Director on first mount (before any goal is chosen). Goal-conditioned variants
 * are produced by `buildStoryboard(goal)` (compose.ts) and swapped in live by the
 * StoryboardBinder via `Director.setStoryboard()` — so this default stays the
 * first-time, goal-neutral journey.
 *
 * Chapter INTERIORS (the M3 cinematic content/mechanics) can change without ever
 * touching this file; composition and ranges live in compose.ts.
 */
export const storyboard: Storyboard = SPINE_STORYBOARD;
