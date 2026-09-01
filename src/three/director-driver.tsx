'use client';

import { useFrame } from '@react-three/fiber';
import { useWorld } from '@/three/world-context';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { damp, clamp } from '@/lib/math';
import {
  adaptiveDamping,
  PROGRESS_DAMPING_REDUCED,
  PROGRESS_SNAP_EPSILON,
} from '@/scroll/scroll-tuning';

/**
 * DirectorDriver (architecture §1, §2, §3).
 *
 * The single heartbeat of the film. Once per frame — BEFORE any system runs —
 * it:
 *   1. damps `progress` toward the `targetProgress` Lenis set (the "weight"),
 *   2. asks the Director to sample the storyboard at that progress,
 *   3. writes the resolved WorldState into the shared `worldRef` (mutable),
 *   4. publishes the damped progress + chapter context back to the scroll store
 *      (for React UI — throttled to real changes to avoid render churn).
 *
 * Systems mounted after this component read `worldRef.current` in their own
 * useFrame. Because this driver renders first in the scene tree, its callback is
 * registered first and therefore runs first — guaranteeing systems always see a
 * fresh world. Rendering itself is owned by the EffectComposer (a later system),
 * which runs at its own priority after all default-priority callbacks.
 *
 * Nothing here uses React state on the hot path; store writes are guarded so
 * they only fire when a value actually changed.
 */
export function DirectorDriver() {
  const { director, worldRef } = useWorld();

  // Store setters are stable references from zustand; safe to read once.
  const scroll = useScrollStore;
  const app = useAppStore;

  useFrame((_state, delta) => {
    // Clamp delta so a tab-restore / GC pause can't teleport the playhead.
    const dt = Math.min(delta, 0.1);

    const s = scroll.getState();
    const reducedMotion = app.getState().reducedMotion;

    // 1. Two-value damped progress with velocity/direction-aware weight
    //    (roadmap §M2 — "heavy but responsive"). The gap to the target encodes
    //    scroll speed/intent; reverse travel gets a slightly snappier floor.
    //    Reduced motion → effectively instant (accessibility, unchanged).
    const gap = s.targetProgress - s.progress;
    const lambda = reducedMotion
      ? PROGRESS_DAMPING_REDUCED
      : adaptiveDamping(gap, s.direction === 'up');
    let progress = damp(s.progress, s.targetProgress, lambda, dt);
    if (Math.abs(progress - s.targetProgress) < PROGRESS_SNAP_EPSILON) {
      progress = s.targetProgress;
    }
    progress = clamp(progress, 0, 1);

    // 2 + 3. Sample the film and publish the world for systems to read.
    worldRef.current = director.sample(progress);

    // 4. Publish to the store for React UI — only on meaningful change.
    if (progress !== s.progress) {
      s.setProgress(progress);
    }

    const ctx = director.resolve(progress);
    if (
      ctx.id !== s.activeChapter ||
      Math.abs(ctx.localProgress - s.chapterLocalProgress) > PROGRESS_SNAP_EPSILON
    ) {
      s.setChapterContext(ctx.id, ctx.localProgress);
    }
  });

  return null;
}
