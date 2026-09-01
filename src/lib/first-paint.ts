import type { AssetEntry, AssetRole, ChapterManifest } from '@/content/manifest';

/**
 * First-paint critical-path policy
 * (architecture §7 Asset Loading — critical set is "coach hero color+depth+mask,
 * hero fonts, minimal fog/env, intro audio … Everything needed for the first
 * meaningful frame — nothing more" and "Never block first paint; stream
 * progressively"; the review's TTI line "exceed ~3–5s to meaningful content and
 * you bounce mobile users"; roadmap M6 L191 "first-paint + TTI optimization").
 *
 * This is the PURE decision layer of first-paint / TTI — the third sibling of the
 * M6 eviction planner (lib/texture-budget) and the predictive-preload planner
 * (lib/preload-plan). Given a chapter manifest, it partitions that chapter's
 * assets into the set the FIRST MEANINGFUL FRAME actually depends on (BLOCKING —
 * the arrival must wait for these before it can mark loaded / begin the emergence
 * beat / invite the first scroll) and the set that may stream in AFTER without
 * ever holding up first paint (DEFERRED — still fetched, so the arrival download
 * is unchanged, just off the critical path). It holds NO DOM, NO `Image`, NO
 * `fetch`, NO timers, NO three.js: it decides which assets are on the critical
 * path, never touches the network. The thin DOM system (systems/asset-loader)
 * consumes this partition and does the actual graceful browser fetch + progress
 * reporting. Keeping the decision pure is what lets us machine-check it offline
 * (scripts/m6-firstpaint-smoke), exactly like eviction and preload.
 *
 * WHY this is the correct partition (re-derived from the code, not assumed):
 *   - color + depth + mask are the arrival plate-set the PhotoSystem dissolves up
 *     from black (photo-system.tsx emergence); on the high/medium tier they ARE
 *     the subject of the first meaningful frame.
 *   - video is the reveal layer that is visible at scroll progress 0 on EVERY tier
 *     (photo-system.tsx: at progress 0 the plate/video blend is 0, so the video
 *     layer carries the frame), and IS the hero on the low 'video-fallback' tier.
 *     So the film's first frame genuinely depends on it — it stays blocking.
 *   - audio is NOT on the critical path. Per the first-paint rule "the first frame
 *     must never depend on optional audio", and because the ambient bed is MUTED
 *     by default and cannot sound until the explicit enter-ceremony gesture (see
 *     systems/audio-system, which owns its OWN element), the intro audio only ever
 *     needs to be WARM in cache, never awaited. §7 still lists intro audio in the
 *     critical DOWNLOAD set, so we do not drop it — the loader still fetches it,
 *     but as DEFERRED work that can never delay emergence / introComplete / TTI
 *     (a stalled audio fetch previously cost up to the media timeout on black).
 *   - fonts and minimal fog/env from §7's critical set are not manifest assets
 *     (fonts are handled by next/font; fog/env are procedural), so they are out of
 *     this partition's scope by construction — this module only ever classifies
 *     the assets a manifest actually declares.
 *
 * DESIGN INVARIANTS (all machine-checked in scripts/m6-firstpaint-smoke.cjs):
 *   - Partition: `blocking` ∪ `deferred` is exactly the manifest's assets, with no
 *     asset in both and none duplicated or invented.
 *   - Order-preserving: both lists keep the manifest's declared asset order, so the
 *     loader reports progress and warms in the authored sequence.
 *   - Audio is never blocking: 'audio' ∉ FIRST_PAINT_CRITICAL_ROLES, so intro audio
 *     can never sit on the first-paint critical path (the core TTI fix).
 *   - The visible arrival layers are always blocking: every asset whose role is
 *     color / depth / mask / video is classified blocking.
 *   - Total & pure: an absent or empty manifest yields empty lists; never throws
 *     for hostile input; never mutates its input; returns fresh arrays.
 *   - Framework-free: no React, no three.js, no DOM, no network — node-testable.
 */

/**
 * The asset roles the first meaningful frame genuinely depends on — the ONLY roles
 * the arrival is allowed to block on. Everything else (notably 'audio') streams in
 * after first paint. Single source of truth: the loader derives its blocking set
 * from exactly this list, so "what blocks first paint" can never drift between the
 * policy and its driver. Order here is documentary; `planFirstPaint` preserves the
 * MANIFEST's order, not this list's.
 */
export const FIRST_PAINT_CRITICAL_ROLES: readonly AssetRole[] = ['color', 'depth', 'mask', 'video'];

/**
 * Is this asset role on the first-paint critical path? Pure membership test against
 * `FIRST_PAINT_CRITICAL_ROLES` (or an injected override, for tests). Total: any role
 * outside the critical set — including 'audio' — is deferred.
 */
export function isFirstPaintCritical(
  role: AssetRole,
  criticalRoles: readonly AssetRole[] = FIRST_PAINT_CRITICAL_ROLES,
): boolean {
  return criticalRoles.includes(role);
}

/** Options for `planFirstPaint` (tests inject an explicit critical-role set). */
export interface FirstPaintOptions {
  /** Override which roles are first-paint critical (defaults to FIRST_PAINT_CRITICAL_ROLES). */
  readonly criticalRoles?: readonly AssetRole[];
}

/**
 * The first-paint partition of one chapter's assets.
 *
 * The loader awaits `blocking` before it marks the arrival loaded and starts the
 * emergence beat; it fetches `deferred` too (so the arrival download is unchanged)
 * but never lets that fetch gate first paint / TTI.
 */
export interface FirstPaintPlan {
  /** Assets the first meaningful frame depends on — awaited before `loaded`. */
  readonly blocking: readonly AssetEntry[];
  /** Assets that stream in after first paint — fetched, never awaited. */
  readonly deferred: readonly AssetEntry[];
}

/**
 * Partition a chapter manifest's assets into the first-paint BLOCKING set (the
 * arrival must wait for these) and the DEFERRED set (fetched after, never gating
 * first paint), preserving the manifest's declared order in both.
 *
 * Total & pure: an absent/empty manifest yields `{ blocking: [], deferred: [] }`;
 * never throws, never mutates the manifest, returns fresh arrays.
 */
export function planFirstPaint(
  manifest: ChapterManifest | undefined,
  options?: FirstPaintOptions,
): FirstPaintPlan {
  const assets = manifest ? manifest.assets : [];
  const criticalRoles = options?.criticalRoles ?? FIRST_PAINT_CRITICAL_ROLES;

  const blocking: AssetEntry[] = [];
  const deferred: AssetEntry[] = [];
  for (const asset of assets) {
    if (isFirstPaintCritical(asset.role, criticalRoles)) {
      blocking.push(asset);
    } else {
      deferred.push(asset);
    }
  }

  return { blocking, deferred };
}
