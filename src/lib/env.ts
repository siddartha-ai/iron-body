/**
 * Typed, validated access to environment variables.
 *
 * Centralizes all `process.env` reads so the rest of the codebase never touches
 * `process.env` directly. Only NEXT_PUBLIC_* vars are readable on the client.
 * M0 defines the contract; later milestones consume these values.
 */

type QualityTierPreference = 'high' | 'medium' | 'low' | 'auto';

function readString(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function readBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return fallback;
}

function readTierPreference(value: string | undefined): QualityTierPreference {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'high' || normalized === 'medium' || normalized === 'low') {
    return normalized;
  }
  return 'auto';
}

export const env = {
  siteUrl: readString(process.env.NEXT_PUBLIC_SITE_URL, 'http://localhost:3000'),
  siteName: readString(process.env.NEXT_PUBLIC_SITE_NAME, 'ATLAS'),
  forceQualityTier: readTierPreference(process.env.NEXT_PUBLIC_FORCE_QUALITY_TIER),
  enableAudio: readBool(process.env.NEXT_PUBLIC_ENABLE_AUDIO, true),
  enableDevOverlay: readBool(process.env.NEXT_PUBLIC_ENABLE_DEV_OVERLAY, false),
  analyticsId: readString(process.env.NEXT_PUBLIC_ANALYTICS_ID, ''),
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV === 'development',
} as const;

export type Env = typeof env;
export type { QualityTierPreference };
