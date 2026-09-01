import { env } from '@/lib/env';

/**
 * Feature flags (architecture §12; roadmap M0 "feature flags").
 *
 * Central switchboard resolved from environment + build mode. Systems read
 * these instead of scattering env checks. No behavior is implemented in M0;
 * this defines the contract the later subsystems consume.
 */
export const featureFlags = {
  /** Audio subsystem enabled at all (runtime still muted-by-default). */
  audio: env.enableAudio,
  /** On-screen developer/perf overlay (FPS, tier, progress readout). */
  devOverlay: env.enableDevOverlay || env.isDevelopment,
  /** Analytics/conversion tracking (wired in M4). */
  analytics: env.analyticsId.length > 0,
} as const;

export type FeatureFlags = typeof featureFlags;
