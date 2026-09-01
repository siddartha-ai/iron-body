'use client';

import { useEffect } from 'react';
import { useWorld } from '@/three/world-context';
import { usePersonalizationStore } from '@/stores/personalization-store';
import { buildStoryboard } from '@/story/compose';

/**
 * StoryboardBinder (roadmap §M2 — "storyboard supports goal-conditioned variants
 * so the journey reshapes"; architecture §1 — the goal-swap seam).
 *
 * The IN-CANVAS half of personalization: it lives inside the WorldProvider so it
 * can reach the single Director, and it swaps the Director's storyboard whenever
 * the selected goal changes. This is precisely the seam Director.setStoryboard()
 * was built for (see its M0 comment). Because a goal is a uniform re-grade of the
 * one shared spine — not a separate journey — the swap keeps the playhead,
 * chapter ranges and every transition boundary identical; only the grade changes.
 *
 * Splitting this from the DOM-side PersonalizationController is deliberate:
 * React context does not cross the R3F reconciler boundary, so the piece that
 * needs the Director must be mounted under the canvas. It renders nothing and
 * never runs in the frame loop — the next Director.sample() simply reads the new
 * storyboard, so the re-grade rides the existing damped playhead with no seam.
 *
 * Mount-time is a no-op: buildStoryboard(null) returns the same neutral spine the
 * Director already holds, so the initial effect re-sets an identical storyboard.
 */
export function StoryboardBinder() {
  const { director } = useWorld();
  const goal = usePersonalizationStore((s) => s.goal);

  useEffect(() => {
    director.setStoryboard(buildStoryboard(goal));
  }, [director, goal]);

  return null;
}
