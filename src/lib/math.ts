/**
 * Small, pure math helpers for interpolation and scroll damping.
 * Dependency-free and unit-testable. Used by the Director, scroll bridge,
 * and easing registry.
 */

/** Clamp `value` into the inclusive range [min, max]. */
export function clamp(value: number, min = 0, max = 1): number {
  return value < min ? min : value > max ? max : value;
}

/** Linear interpolation from `a` to `b` by `t` (t is not clamped). */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Frame-rate-independent damped approach ("chase"), used by the two-value
 * scroll model to give scroll its weight without lag.
 *
 * `lambda` is the smoothing rate (higher = snappier); `dt` is the frame delta
 * in seconds. This is the exponential-decay form, stable across variable
 * frame rates (unlike a naive per-frame lerp).
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(target, current, Math.exp(-lambda * dt));
}

/** Inverse lerp: where does `value` sit within [a, b] as a 0..1 fraction. */
export function inverseLerp(a: number, b: number, value: number): number {
  if (a === b) return 0;
  return (value - a) / (b - a);
}

/** Re-map `value` from range [inMin, inMax] onto [outMin, outMax]. */
export function remap(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
): number {
  return lerp(outMin, outMax, inverseLerp(inMin, inMax, value));
}

/** Smoothstep (Hermite) easing between edge0 and edge1. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp(inverseLerp(edge0, edge1, x), 0, 1);
  return t * t * (3 - 2 * t);
}
