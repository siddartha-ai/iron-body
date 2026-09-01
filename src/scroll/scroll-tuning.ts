/**
 * Scroll tuning — the "weight" half of the two-value scroll model (§2).
 *
 * Lenis smooths raw input into `targetProgress`. The Director driver then damps
 * a second value, `progress`, toward that target every frame. THIS is where the
 * cinema-dolly weight lives — not in cranking Lenis (which only adds lag). These
 * constants are isolated so the reduced-motion path and any future scrub UI can
 * share the exact same feel.
 */

import { smoothstep } from '@/lib/math';

/**
 * Exponential damping rate for `progress` chasing `targetProgress`.
 * Lower = heavier/slower (more weight); higher = snappier. ~5 gives a weighted
 * settle that still feels responsive at 60fps. This is the FLOOR of the adaptive
 * curve below — the weight the playhead settles with when the user is at rest.
 */
export const PROGRESS_DAMPING = 5;

/**
 * Ceiling of the adaptive damping curve (roadmap §M2 — "heavy but responsive;
 * velocity awareness"). When the user scrolls fast or jumps chapters the gap to
 * the target widens; letting the rate climb toward this cap keeps the film from
 * trailing seconds behind an intentional move, without ever losing the weight of
 * small, slow moves.
 */
export const DAMPING_RESPONSIVE_CAP = 9;

/**
 * Reverse-travel floor (roadmap §M2 — "direction awareness"). Scrubbing UP is a
 * navigational act — the visitor is re-finding a moment — so reverse travel gets
 * a slightly snappier floor than the heavy forward dolly. Kept subtle so the
 * feel stays cinematic, not twitchy.
 */
export const PROGRESS_DAMPING_REVERSE_FLOOR = 6;

/** Gap (|target − progress|) at/below which damping is fully "heavy" (weight). */
export const DAMPING_GAP_LOW = 0.015;

/** Gap at/above which damping is fully "responsive" (catches large/fast moves). */
export const DAMPING_GAP_HIGH = 0.22;

/**
 * Velocity/direction-aware damping rate (§2; roadmap §M2). Pure function of the
 * distance the playhead still has to travel (`gap`) and travel direction —
 * isolated here so the DirectorDriver stays declarative and this feel is
 * unit-testable and shareable.
 *
 * Why the GAP and not raw Lenis velocity: the gap is a unit-independent proxy for
 * intent. Fast scrolling races the target ahead → the gap widens → the rate
 * climbs (responsive); the instant the user rests, the gap collapses → the rate
 * returns to the heavy floor → the playhead settles like a weighted dolly. It
 * also makes chapter-nav jumps read as a single decisive glide rather than a
 * multi-second drift. Reduced motion bypasses this entirely (near-instant).
 */
export function adaptiveDamping(gap: number, reversing = false): number {
  const t = smoothstep(DAMPING_GAP_LOW, DAMPING_GAP_HIGH, Math.abs(gap));
  const floor = reversing ? PROGRESS_DAMPING_REVERSE_FLOOR : PROGRESS_DAMPING;
  return floor + (DAMPING_RESPONSIVE_CAP - floor) * t;
}

/**
 * Reduced-motion damping. Effectively instant so the calm variant tracks scroll
 * 1:1 with no drift (no smoothing, no overshoot) — accessibility first.
 */
export const PROGRESS_DAMPING_REDUCED = 1000;

/** Below this |progress - target| delta we snap to target to avoid dithering. */
export const PROGRESS_SNAP_EPSILON = 1e-4;

/** Low-pass factor for the reported scroll velocity (0..1; higher = smoother). */
export const VELOCITY_SMOOTHING = 0.8;
