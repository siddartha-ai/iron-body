import type { QualityTier } from '@/types';

/**
 * Quality tiers & adaptive-quality settings (architecture §8).
 *
 * Each tier defines the *fidelity knobs* the PerformanceManager will apply.
 * INVARIANT: art direction (palette, composition, pacing, emotion) is identical
 * across tiers — only these fidelity values scale. This file is data only; the
 * PerformanceManager (a later milestone) reads it. No rendering happens in M0.
 */

/** How the hero beat is rendered at a given tier (architecture §6, §8). */
export type HeroRenderMode = 'realtime-2.5d' | 'realtime-2.5d-lite' | 'video-fallback';

/** Post-processing fidelity level. */
export type PostLevel = 'full' | 'reduced' | 'off';

/** Shadow rendering strategy. */
export type ShadowMode = 'dynamic-soft' | 'baked' | 'baked-only';

export interface QualitySettings {
  readonly tier: QualityTier;
  /** Device-pixel-ratio ceiling (adaptive DPR clamps to this). */
  readonly maxDpr: number;
  /** Post stack: bloom / DOF / AO. */
  readonly post: PostLevel;
  /** Enable depth-of-field specifically (cheaper to gate independently). */
  readonly dof: boolean;
  /** Ambient occlusion in the post stack. */
  readonly ao: boolean;
  /** Max particle count budget (dust/chalk/smoke). */
  readonly particleBudget: number;
  /** Shadow strategy. */
  readonly shadows: ShadowMode;
  /** How the hero is rendered. */
  readonly hero: HeroRenderMode;
  /** PhotoLayer plane subdivisions (parallax fidelity vs. vertex cost). */
  readonly photoSubdivisions: number;
  /** Texture resolution cap (longest edge, px) for streamed assets. */
  readonly maxTextureSize: number;
}

/**
 * The canonical tier table. Values mirror architecture §8's knob matrix.
 */
export const QUALITY_TIERS: Record<QualityTier, QualitySettings> = {
  high: {
    tier: 'high',
    maxDpr: 2,
    post: 'full',
    dof: true,
    ao: true,
    particleBudget: 4000,
    shadows: 'dynamic-soft',
    hero: 'realtime-2.5d',
    photoSubdivisions: 128,
    maxTextureSize: 2048,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    post: 'reduced', // bloom + light DOF
    dof: true,
    ao: false,
    particleBudget: 1500,
    shadows: 'baked',
    hero: 'realtime-2.5d-lite', // fewer subdivisions
    photoSubdivisions: 64,
    maxTextureSize: 1024,
  },
  low: {
    tier: 'low',
    maxDpr: 1,
    post: 'off', // baked-in look
    dof: false,
    ao: false,
    particleBudget: 300, // minimal / sprite fog
    shadows: 'baked-only',
    hero: 'video-fallback',
    photoSubdivisions: 32,
    maxTextureSize: 768,
  },
};

/** The tier to assume before GPU detection / FPS sampling has run. */
export const DEFAULT_QUALITY_TIER: QualityTier = 'high';

export function getQualitySettings(tier: QualityTier): QualitySettings {
  return QUALITY_TIERS[tier];
}
