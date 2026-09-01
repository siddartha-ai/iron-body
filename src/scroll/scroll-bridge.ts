import type Lenis from 'lenis';
import type { ChapterId } from '@/story/schema';
import { clamp } from '@/lib/math';
import { progressForChapter } from '@/story/compose';

/**
 * Scroll bridge (roadmap §M2 — "Wayfinding + agency: chapter access … an
 * escape/express affordance"; architecture §2 — "Lenis is the single scroll
 * authority").
 *
 * The wayfinding rail, the goal selector, the skip-intro path and the express
 * "apply now" escape all need to MOVE the playhead — but §2 forbids a second
 * scroll authority, and the one Lenis instance lives privately inside the
 * `useLenis` hook. This module is the thin, framework-agnostic seam between them:
 * `useLenis` registers its instance here on mount (and clears it on unmount), and
 * UI calls `scrollToProgress` / `scrollToChapter` without ever holding a Lenis
 * reference or spawning a rival scroller.
 *
 * Driving Lenis (rather than `window.scrollTo`) keeps it the sole authority: the
 * animated scroll updates `targetProgress` through the normal onScroll path, and
 * the DirectorDriver's damping then carries the film — so a chapter jump reads as
 * one deliberate, weighted glide, not a teleport.
 */

let currentLenis: Lenis | null = null;

/** Heavy, deliberate default glide for programmatic navigation (seconds). */
const NAV_SCROLL_DURATION = 1.2;

/** Register the single Lenis instance (called by useLenis on mount). */
export function registerLenis(lenis: Lenis): void {
  currentLenis = lenis;
}

/**
 * Clear the registered instance (called by useLenis cleanup). Guarded so a
 * remount race can't null out a newer instance.
 */
export function unregisterLenis(lenis: Lenis): void {
  if (currentLenis === lenis) currentLenis = null;
}

export interface ScrollToOptions {
  /** Snap immediately with no glide (used by the reduced-motion path). */
  readonly immediate?: boolean;
  /** Override the glide duration in seconds. */
  readonly duration?: number;
}

/** True once a Lenis instance is registered (client-side, post-mount). */
export function isScrollReady(): boolean {
  return currentLenis !== null;
}

/**
 * Scroll the document so the damped playhead travels to `progress` (0..1).
 * Converts normalized progress into a document offset and hands it to Lenis. No
 * throw and no-op if Lenis is not mounted yet (SSR / pre-hydration).
 */
export function scrollToProgress(progress: number, options: ScrollToOptions = {}): void {
  if (!currentLenis || typeof window === 'undefined') return;

  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  const target = clamp(progress, 0, 1) * max;

  currentLenis.scrollTo(target, {
    immediate: options.immediate ?? false,
    duration: options.duration ?? NAV_SCROLL_DURATION,
    lock: true,
  });
}

/** Scroll to the start of a chapter (lands just inside it; see progressForChapter). */
export function scrollToChapter(id: ChapterId, options: ScrollToOptions = {}): void {
  scrollToProgress(progressForChapter(id), options);
}
