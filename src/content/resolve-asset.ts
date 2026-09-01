import { manifests } from '@/content/manifest';
import type { AssetEntry, AssetVariant } from '@/content/manifest';
import type { ChapterId } from '@/story/schema';
import type { QualityTier } from '@/types';

/**
 * Asset resolution boundary (architecture §7, §10).
 *
 * Presentation code never hardcodes a URL or reaches into `public/`. It holds a
 * logical asset id (from a content `MediaRef`) and asks this module for the URL
 * appropriate to the active quality tier. That indirection is what lets the real
 * KTX2 pipeline assets (with true per-tier variants) drop in at M7 without
 * touching a single component.
 *
 * M1 placeholders expose the same URL for every tier; the tier-selection logic
 * is already here so it "just works" when real variants arrive.
 */

/** Flatten every asset across all chapter manifests into one id→entry map. */
const assetIndex: ReadonlyMap<string, AssetEntry> = (() => {
  const map = new Map<string, AssetEntry>();
  for (const manifest of Object.values(manifests)) {
    if (!manifest) continue;
    for (const asset of manifest.assets) {
      map.set(asset.id, asset);
    }
  }
  return map;
})();

/** Tier preference order for graceful fallback if a variant is missing. */
const TIER_FALLBACK: Record<QualityTier, readonly QualityTier[]> = {
  high: ['high', 'medium', 'low'],
  medium: ['medium', 'high', 'low'],
  low: ['low', 'medium', 'high'],
};

function pickVariant(
  variants: readonly AssetVariant[],
  tier: QualityTier,
): AssetVariant | undefined {
  for (const t of TIER_FALLBACK[tier]) {
    const found = variants.find((v) => v.tier === t);
    if (found) return found;
  }
  return variants[0];
}

/**
 * Resolve a logical asset id to a URL for the given tier. Returns `null` if the
 * id is unknown (caller decides how to degrade — e.g. skip the layer). Never
 * throws, so a missing placeholder can't crash a frame.
 */
export function resolveAssetUrl(id: string, tier: QualityTier): string | null {
  if (id.length === 0) return null;
  const entry = assetIndex.get(id);
  if (!entry) return null;
  const variant = pickVariant(entry.variants, tier);
  return variant ? variant.url : null;
}

/** Look up the full asset entry (role, colorSpace, variants) by id. */
export function getAssetEntry(id: string): AssetEntry | undefined {
  return assetIndex.get(id);
}

/** All asset URLs for a chapter at a tier — used to warm the loader/Preload. */
export function chapterAssetUrls(chapter: ChapterId, tier: QualityTier): string[] {
  const manifest = manifests[chapter];
  if (!manifest) return [];
  const urls: string[] = [];
  for (const asset of manifest.assets) {
    const variant = pickVariant(asset.variants, tier);
    if (variant) urls.push(variant.url);
  }
  return urls;
}
