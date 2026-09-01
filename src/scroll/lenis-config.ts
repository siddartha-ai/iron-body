import { atlasScroll } from '@/story/easing';

/**
 * Lenis configuration (architecture §2 — "Lenis is the single scroll
 * authority"). We do NOT use drei <ScrollControls>; running two smooth-scroll
 * systems fights and produces the "floaty/laggy" feel the brief forbids.
 *
 * These options tune Lenis's own smoothing. The heavier "cinema dolly weight"
 * comes from the SECOND value in the two-value model (see scroll-store: the
 * damped `progress` chasing `targetProgress` in useFrame) — not from cranking
 * Lenis alone, which would introduce lag.
 */

export const LENIS_OPTIONS = {
  /** Smoothing duration (s). Kept moderate; weight is added downstream. */
  duration: 1.1,
  /**
   * Heavy, weighted scroll ease-out. Sourced from the ONE bespoke easing registry
   * (M5 Ch3 `atlasScroll`) rather than an inline curve — same math as before, so
   * the locked M2 scroll pacing is unchanged; only its home moved.
   */
  easing: atlasScroll,
  /** Vertical only. */
  orientation: 'vertical' as const,
  gestureOrientation: 'vertical' as const,
  /** Let wheel/touch drive; we read normalized progress from Lenis. */
  smoothWheel: true,
  /** Touch multiplier tuned for the mobile audience. */
  touchMultiplier: 1.2,
  wheelMultiplier: 1,
} as const;

export type LenisOptions = typeof LENIS_OPTIONS;
