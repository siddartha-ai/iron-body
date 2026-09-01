import type { ChapterId } from '@/story/schema';
import type { QualityTier } from '@/types';

/**
 * Asset manifest schema (architecture §7 Asset Loading, §10).
 *
 * Per-chapter manifests list every asset, its role, tier variants, color space,
 * dimensions, and byte size — consumed by the content slot layer and the
 * predictive loader. Produced by the asset pipeline when real photos arrive.
 * M0 defines the types + an empty manifest map.
 */

export type AssetRole =
  | 'color'
  | 'depth'
  | 'mask'
  | 'normal'
  | 'ao'
  | 'roughness'
  | 'data' // channel-packed
  | 'shadow'
  | 'reflect'
  | 'video'
  | 'audio'
  | 'hdri'
  | 'font';

export type ColorSpace = 'srgb' | 'linear';

/** One deliverable file, at one quality tier. */
export interface AssetVariant {
  readonly tier: QualityTier;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly bytes: number;
}

/** A logical asset with per-tier variants. */
export interface AssetEntry {
  readonly id: string;
  readonly role: AssetRole;
  readonly colorSpace: ColorSpace;
  readonly variants: readonly AssetVariant[];
}

/** Everything needed for one chapter, plus its computed memory footprint. */
export interface ChapterManifest {
  readonly chapter: ChapterId;
  readonly assets: readonly AssetEntry[];
  /** Estimated resident GPU texture memory (MB) at the high tier. */
  readonly estimatedMemoryMb: number;
}

export type ManifestMap = Readonly<Partial<Record<ChapterId, ChapterManifest>>>;

/**
 * ARRIVAL is WIRED TO REAL PHOTOGRAPHY (M7). The arrival chapter manifest points
 * at the authorized side-profile-under-spotlight production photograph, processed
 * by the asset pipeline (scripts/m7-ingest.py) into true per-tier color + depth +
 * mask plates and a coherent fade-up reveal video. This was done by editing ONLY
 * the arrival entries below — no content slot or component changes (architecture
 * §10; roadmap R6). KTX2 encoding + a hand-refined depth pass remain the flagged
 * follow-up assets; the interim ships JPEG color + PNG data maps.
 *
 * Every OTHER chapter (discipline / transformation / legacy / decision) is still
 * placeholder-first: no confident authorized M7 role exists for the remaining four
 * photographs yet, so those chapters keep sharing the M1 stand-in files via the
 * factories below (every tier shares one placeholder URL) so the slice runs
 * everywhere without lying about art direction. The four unwired photographs are
 * staged as graded masters in public/assets/photos/masters (NOT discarded, NOT
 * forced into a slot).
 *
 * The predictive loader / eviction logic (§7) consumes this map only through
 * `resolveAssetUrl` (see resolve-asset.ts).
 */

/** One placeholder variant shared across all tiers (single source for M1). */
function placeholderVariants(
  url: string,
  width: number,
  height: number,
  bytes: number,
): readonly AssetVariant[] {
  const tiers: QualityTier[] = ['high', 'medium', 'low'];
  return tiers.map((tier) => ({ tier, url, width, height, bytes }));
}

/**
 * Placeholder-first asset factories (M3).
 *
 * Every M3 slot reuses the M1 stand-in files (the coach-hero plates + the
 * hero-reveal video), so nothing 404s when a later chunk actually renders these
 * chapters. Real, per-plate pipeline assets replace them at M7 by editing only
 * these entries — no content slot or component changes (architecture §10; roadmap
 * R6). Dimensions/bytes mirror the arrival plates so the memory estimates below
 * stay honest against the real files on disk.
 */
const PLACEHOLDER = {
  color: '/assets/photos/coach-hero.color.png',
  depth: '/assets/depth/coach-hero.depth.png',
  mask: '/assets/masks/coach-hero.mask.png',
  video: '/assets/videos/hero-reveal.mp4',
} as const;

function colorAsset(id: string): AssetEntry {
  return {
    id,
    role: 'color',
    colorSpace: 'srgb',
    variants: placeholderVariants(PLACEHOLDER.color, 1536, 2048, 2_252_800),
  };
}

function depthAsset(id: string): AssetEntry {
  return {
    id,
    role: 'depth',
    colorSpace: 'linear',
    variants: placeholderVariants(PLACEHOLDER.depth, 1536, 2048, 88_064),
  };
}

function maskAsset(id: string): AssetEntry {
  return {
    id,
    role: 'mask',
    colorSpace: 'linear',
    variants: placeholderVariants(PLACEHOLDER.mask, 1536, 2048, 40_960),
  };
}

function videoAsset(id: string): AssetEntry {
  return {
    id,
    role: 'video',
    colorSpace: 'srgb',
    variants: placeholderVariants(PLACEHOLDER.video, 1280, 720, 106_496),
  };
}

/** A full PhotoLayer plate set (color + depth + mask) for one slot-id prefix. */
function plateAssets(prefix: string): AssetEntry[] {
  return [
    colorAsset(`${prefix}.color`),
    depthAsset(`${prefix}.depth`),
    maskAsset(`${prefix}.mask`),
  ];
}

export const manifests: ManifestMap = {
  arrival: {
    chapter: 'arrival',
    assets: [
      // M7 — REAL production hero. The authorized side-profile-under-spotlight
      // photograph, run through the asset pipeline (grade → focal-crop to the
      // locked 3:4 PLANE_ASPECT → mask → conservative relief-depth → per-tier
      // resize) by scripts/m7-ingest.py. Unlike placeholderVariants (one file
      // shared across every tier), each tier is now a DISTINCT pipeline output, so
      // medium/low download + upload strictly less. The high tier stays 1536×2048
      // so the resident-memory estimate below — and the M6 texture-budget /
      // eviction / preload math that derives memory from width×height×4 — are
      // unchanged. Color = JPEG q90 sRGB; depth/mask = 8-bit PNG data maps (linear,
      // NoColorSpace in the shader). KTX2 + a hand-refined depth pass remain the
      // flagged follow-up assets; these are the honest interim.
      {
        id: 'coach-hero.color',
        role: 'color',
        colorSpace: 'srgb',
        variants: [
          {
            tier: 'high',
            url: '/assets/photos/coach_arrival_hero_color_high.jpg',
            width: 1536,
            height: 2048,
            bytes: 157_744,
          },
          {
            tier: 'medium',
            url: '/assets/photos/coach_arrival_hero_color_medium.jpg',
            width: 1152,
            height: 1536,
            bytes: 102_119,
          },
          {
            tier: 'low',
            url: '/assets/photos/coach_arrival_hero_color_low.jpg',
            width: 768,
            height: 1024,
            bytes: 54_845,
          },
        ],
      },
      {
        id: 'coach-hero.depth',
        role: 'depth',
        colorSpace: 'linear',
        variants: [
          {
            tier: 'high',
            url: '/assets/depth/coach_arrival_hero_depth_high.png',
            width: 1536,
            height: 2048,
            bytes: 144_748,
          },
          {
            tier: 'medium',
            url: '/assets/depth/coach_arrival_hero_depth_medium.png',
            width: 1152,
            height: 1536,
            bytes: 85_986,
          },
          {
            tier: 'low',
            url: '/assets/depth/coach_arrival_hero_depth_low.png',
            width: 768,
            height: 1024,
            bytes: 43_817,
          },
        ],
      },
      {
        id: 'coach-hero.mask',
        role: 'mask',
        colorSpace: 'linear',
        variants: [
          {
            tier: 'high',
            url: '/assets/masks/coach_arrival_hero_mask_high.png',
            width: 1536,
            height: 2048,
            bytes: 60_270,
          },
          {
            tier: 'medium',
            url: '/assets/masks/coach_arrival_hero_mask_medium.png',
            width: 1152,
            height: 1536,
            bytes: 37_686,
          },
          {
            tier: 'low',
            url: '/assets/masks/coach_arrival_hero_mask_low.png',
            width: 768,
            height: 1024,
            bytes: 20_927,
          },
        ],
      },
      {
        // M7 follow-on — the REAL production reveal, VIDEO-ONLY revision (2026-08-24).
        // The user's uploaded clip (coach.MOV — 2160×3840 9:16, 24fps, 19s, ~97 MB,
        // with PCM audio + an iPhone timed-metadata track) run through the existing
        // ffmpeg tooling (scripts/m7-hero-video.py). The FIRST attempt cover-cropped
        // 9:16→16:9, which sliced Randy's body wrong on-device and was rejected; this
        // revision instead COMPOSITES the subject full-height + undistorted over a
        // blurred, darkened surround DERIVED FROM THE VIDEO ITSELF (never a second
        // photo), baked to a true 16:9 file so it still drops onto the existing 16:9
        // VideoLayer plane with no render-code change. Audio + data streams stripped,
        // downscaled PER TIER, H.264 High / yuv420p (Safari-safe), +faststart so the
        // first frame decodes almost immediately and never stalls first paint. Each
        // tier is a DISTINCT file so medium/low download strictly less; high stays
        // 1280×720 (matches the prior reveal) so the resident-memory estimate + the M6
        // texture-budget / eviction / preload math are UNCHANGED.
        //
        // Used exactly as the user's footage — no fabrication, no re-cut. FLAGGED: the
        // source carries BURNED-IN yellow kinetic marketing text and a visible camera
        // rig, and does not loop seamlessly (first↔last frame differ). Neither is
        // fixable without editing/regenerating content, which is forbidden — so the
        // player instead PLAYS ONCE and holds the final frame (no visible loop jump;
        // see video-layer.tsx). This video is the SOLE normal-motion hero visual on
        // every tier (no video→photo cross-dissolve). Under REDUCED MOTION the video is
        // not mounted at all — the video-derived poster still shows instead (calm hero;
        // see photo-system.tsx) — so it can never autoplay.
        id: 'hero-reveal.video',
        role: 'video',
        colorSpace: 'srgb',
        variants: [
          {
            tier: 'high',
            url: '/assets/videos/coach_arrival_hero_video_high.mp4',
            width: 1280,
            height: 720,
            bytes: 3_222_307,
          },
          {
            tier: 'medium',
            url: '/assets/videos/coach_arrival_hero_video_medium.mp4',
            width: 960,
            height: 540,
            bytes: 2_064_105,
          },
          {
            tier: 'low',
            url: '/assets/videos/coach_arrival_hero_video_low.mp4',
            width: 640,
            height: 360,
            bytes: 1_056_867,
          },
        ],
      },
      {
        // VIDEO-DERIVED POSTER / reduced-motion still (M7 video-only revision). A
        // single representative frame of the reveal (front-facing standing pose, head
        // clearly visible) run through the SAME composite filter, so it matches the
        // video's framing exactly. Role 'color'/sRGB = it loads through the standard
        // image path (loadImage) and mounts on the existing 16:9 plane. Shown UNDER the
        // video while it buffers (no blank/white hero) AND as the prefers-reduced-motion
        // still. It is a frame FROM the video — never the old side-profile photograph.
        // Small (≈16–55 KB/tier); the arrival resident-memory estimate below already
        // dominates and stays a conservative 19 MB.
        id: 'hero-reveal.poster',
        role: 'color',
        colorSpace: 'srgb',
        variants: [
          {
            tier: 'high',
            url: '/assets/photos/coach_arrival_hero_poster_high.jpg',
            width: 1280,
            height: 720,
            bytes: 55_354,
          },
          {
            tier: 'medium',
            url: '/assets/photos/coach_arrival_hero_poster_medium.jpg',
            width: 960,
            height: 540,
            bytes: 31_456,
          },
          {
            tier: 'low',
            url: '/assets/photos/coach_arrival_hero_poster_low.jpg',
            width: 640,
            height: 360,
            bytes: 16_380,
          },
        ],
      },
      {
        id: 'heartbeat.audio',
        role: 'audio',
        colorSpace: 'srgb',
        variants: placeholderVariants('/assets/audio/heartbeat.m4a', 0, 0, 4_096),
      },
    ],
    // color(RGBA) + depth(R) + mask(R) at 1536×2048 high tier ≈ 19 MB resident;
    // well under the 256 MB mobile per-chapter cap (§8 R3).
    estimatedMemoryMb: 19,
  },

  // Ch2 — DISCIPLINE. One training plate (real-time 2.5D) + the scroll-scrubbed
  // training video. One resident plate set ≈ 19 MB (§8 R3).
  discipline: {
    chapter: 'discipline',
    assets: [...plateAssets('discipline-training'), videoAsset('discipline-training.video')],
    estimatedMemoryMb: 19,
  },

  // Ch3 — TRANSFORMATION. Catalogues all four goal-conditioned before/after
  // pairs, but the dissolve system only ever holds the ACTIVE goal's pair
  // resident (before + after ≈ 2 plate sets ≈ 38 MB); the other three paths are
  // available alternatives, swapped in on goal change, never simultaneously
  // resident — so the true footprint stays well under the 256 MB cap (§8 R3).
  // The predictive loader (§7, later milestone) will evict inactive pairs.
  transformation: {
    chapter: 'transformation',
    assets: [
      ...plateAssets('transformation-fat-loss.before'),
      ...plateAssets('transformation-fat-loss.after'),
      ...plateAssets('transformation-muscle.before'),
      ...plateAssets('transformation-muscle.after'),
      ...plateAssets('transformation-recomp.before'),
      ...plateAssets('transformation-recomp.after'),
      ...plateAssets('transformation-prep.before'),
      ...plateAssets('transformation-prep.after'),
    ],
    estimatedMemoryMb: 38,
  },

  // Ch4 — LEGACY. A light 3D backdrop plate (the only GPU-resident texture ≈ 19
  // MB); the client-story portraits are DOM <img> in the overlay (Ch4 is "DOM/UI
  // over a light 3D backdrop", §6), catalogued here so they resolve + preload
  // through the same manifest path, not counted as three.js texture memory.
  legacy: {
    chapter: 'legacy',
    assets: [
      ...plateAssets('legacy-portrait'),
      colorAsset('testimonial-marcus.portrait'),
      colorAsset('testimonial-priya.portrait'),
      colorAsset('testimonial-james.portrait'),
      colorAsset('testimonial-devon.portrait'),
    ],
    estimatedMemoryMb: 19,
  },

  // Ch5 — DECISION. One direct-gaze portrait plate (real-time 2.5D), bookending
  // the arrival. One resident plate set ≈ 19 MB (§8 R3).
  decision: {
    chapter: 'decision',
    assets: [...plateAssets('decision-portrait')],
    estimatedMemoryMb: 19,
  },
};
