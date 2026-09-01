import { create } from 'zustand';
import { DEFAULT_QUALITY_TIER, getQualitySettings, type QualitySettings } from '@/config/quality';
import type { QualityTier } from '@/types';

/**
 * useQualityStore (architecture §2, §8).
 *
 * Written by the PerformanceManager (a later milestone). Holds the active
 * quality tier and its resolved settings + the live adaptive DPR. Consumers
 * (renderer, systems) read `settings` to scale fidelity. In M0 this is the
 * plumbing only — nothing writes to it during a session yet.
 */
export interface QualityState {
  tier: QualityTier;
  settings: QualitySettings;
  /** Live device-pixel-ratio the renderer should use (≤ settings.maxDpr). */
  dpr: number;
  /** Whether the tier was forced (env / debug) vs. auto-detected. */
  forced: boolean;

  setTier: (tier: QualityTier, forced?: boolean) => void;
  setDpr: (dpr: number) => void;
}

export const useQualityStore = create<QualityState>((set) => ({
  tier: DEFAULT_QUALITY_TIER,
  settings: getQualitySettings(DEFAULT_QUALITY_TIER),
  dpr: 1,
  forced: false,

  setTier: (tier, forced = false) => set({ tier, settings: getQualitySettings(tier), forced }),
  setDpr: (dpr) => set({ dpr }),
}));
