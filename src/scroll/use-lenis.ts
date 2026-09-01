'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import { LENIS_OPTIONS } from '@/scroll/lenis-config';
import { VELOCITY_SMOOTHING } from '@/scroll/scroll-tuning';
import { registerLenis, unregisterLenis } from '@/scroll/scroll-bridge';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import type { ScrollDirection } from '@/types';

/**
 * useLenis (architecture §2 — "Lenis is the single scroll authority").
 *
 * Instantiates ONE Lenis instance over the document, drives its RAF loop, and
 * writes the raw normalized scroll into the scroll store as `targetProgress`
 * (plus direction + a smoothed velocity). It does NOT compute the damped
 * `progress` — that is the DirectorDriver's job inside the R3F frame loop, so
 * the film's playhead and the render share one clock (the two-value model).
 *
 * Under reduced-motion we disable Lenis smoothing entirely and read native
 * scroll, so the calm variant tracks 1:1 with zero inertia (accessibility).
 */
export function useLenis(): void {
  const setTargetProgress = useScrollStore((s) => s.setTargetProgress);
  const setDirection = useScrollStore((s) => s.setDirection);
  const setVelocity = useScrollStore((s) => s.setVelocity);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  useEffect(() => {
    const lenis = new Lenis({
      ...LENIS_OPTIONS,
      // Reduced motion: no smoothing → immediate, honest scroll.
      smoothWheel: !reducedMotion,
      duration: reducedMotion ? 0 : LENIS_OPTIONS.duration,
    });

    let smoothedVelocity = 0;

    const onScroll = (e: { progress: number; velocity: number; direction: number }): void => {
      const progress = Number.isFinite(e.progress) ? e.progress : 0;
      setTargetProgress(Math.min(1, Math.max(0, progress)));

      // Low-pass the velocity so downstream reactive cues aren't jittery.
      smoothedVelocity =
        smoothedVelocity * VELOCITY_SMOOTHING + e.velocity * (1 - VELOCITY_SMOOTHING);
      setVelocity(smoothedVelocity);

      const dir: ScrollDirection = e.direction > 0 ? 'down' : e.direction < 0 ? 'up' : 'idle';
      setDirection(dir);
    };

    lenis.on('scroll', onScroll);

    // Expose the single scroll authority to the framework-agnostic bridge so
    // wayfinding/nav/skip/express can move the playhead WITHOUT a second scroller
    // (§2). Purely additive — the M1 scroll behavior is unchanged.
    registerLenis(lenis);

    let rafId = 0;
    const raf = (time: number): void => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.off('scroll', onScroll);
      unregisterLenis(lenis);
      lenis.destroy();
    };
  }, [reducedMotion, setTargetProgress, setDirection, setVelocity]);
}
