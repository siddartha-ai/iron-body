import type { QualityTier } from '@/types';

/**
 * Performance budgets & the PerformanceManager's decision thresholds
 * (architecture §4 PerformanceManager, §8). Data only — enforced from M1.
 */

/** Target frame rates per tier (architecture §8). */
export const FPS_TARGETS: Record<QualityTier, number> = {
  high: 60,
  medium: 60,
  low: 45,
};

/**
 * Hysteresis thresholds so the tier never oscillates: we only downgrade when
 * sustained FPS drops below `downgradeBelow`, and only upgrade when it holds
 * comfortably above `upgradeAbove` for `stableFramesToUpgrade` frames.
 */
export const PERFORMANCE_THRESHOLDS = {
  /** Sample window (frames) used to compute rolling average FPS. */
  sampleWindow: 90,
  /** Downgrade if rolling avg FPS falls below this. */
  downgradeBelow: 45,
  /** Only consider upgrading when rolling avg FPS exceeds this. */
  upgradeAbove: 58,
  /** Consecutive stable frames above `upgradeAbove` required before upgrading. */
  stableFramesToUpgrade: 240,
  /** Grace period (ms) after boot before adaptive changes may occur. */
  bootGraceMs: 2500,
} as const;

/**
 * Bundle-size budgets (KB, gzipped) enforced as a CI gate (architecture §12,
 * roadmap M0). These are ceilings; exceeding them fails the build check.
 */
export const BUNDLE_BUDGETS_KB = {
  /** First-load JS for the initial route. */
  firstLoadJs: 250,
  /** Any single async chunk. */
  perChunk: 180,
} as const;

/**
 * Per-chapter GPU texture-memory ceiling (MB) for the most constrained mobile
 * target (architecture §8 hard constraint R3). The loader/eviction logic keeps
 * resident textures under this on memory-constrained devices.
 */
export const MOBILE_TEXTURE_MEMORY_CAP_MB = 256;
