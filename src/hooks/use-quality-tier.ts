'use client';

import { useQualityStore } from '@/stores/quality-store';
import type { QualitySettings } from '@/config/quality';
import type { QualityTier } from '@/types';

/**
 * useQualityTier (architecture §11 hooks; §8).
 *
 * DOM-side read of the active tier + its resolved settings, for UI that needs to
 * adapt (e.g. showing the calm/lite affordances, or a dev overlay). The 3D
 * systems read the quality store directly in their frame loops; this hook is the
 * ergonomic React accessor.
 */
export function useQualityTier(): { tier: QualityTier; settings: QualitySettings } {
  const tier = useQualityStore((s) => s.tier);
  const settings = useQualityStore((s) => s.settings);
  return { tier, settings };
}
