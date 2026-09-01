/**
 * Shared, cross-cutting types for PROJECT ATLAS.
 *
 * Small, dependency-free primitives used across stores, config, the Director,
 * and systems. Domain-specific types (storyboard, content) live next to their
 * modules; this file holds only the widely-shared vocabulary.
 */

/** A normalized progress value in the range [0, 1]. */
export type Normalized = number;

/** Rendering quality tiers (architecture §8). Art direction is identical across
 *  tiers — only fidelity scales. */
export type QualityTier = 'high' | 'medium' | 'low';

/** Scroll travel direction. */
export type ScrollDirection = 'up' | 'down' | 'idle';

/** A 2D vector, e.g. the normalized `look` input (mouse + gyro unified). */
export interface Vec2 {
  x: number;
  y: number;
}

/** A 3D vector for camera/spline math. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
