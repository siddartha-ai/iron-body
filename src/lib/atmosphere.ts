import { clamp, lerp } from '@/lib/math';
import type { Vec3 } from '@/types';

/**
 * Atmosphere math (architecture §4 EnvironmentSystem, §5 ParticleSystem; roadmap
 * §M5 "particle systems tuned + lit, micro-details — dust-with-camera, evolving
 * reflections"). Pure, framework-free helpers so the two canvas micro-details are
 * node-testable and provably BOUNDED, exactly like the M5 Chunk 1 reactivity math.
 *
 * The systems that consume these (ParticleSystem, EnvironmentSystem) add only the
 * per-frame plumbing (reading the camera, feeding uniforms/material params); the
 * decisions that keep the effects honest — "how much can dust ever shift", "how
 * glossy can the wall ever get", "what does reduced motion do" — live HERE, where
 * they can be exercised offline.
 */

// ── Dust-with-camera ────────────────────────────────────────────────────────
// The named micro-detail: dust reacts to the CAMERA's own translation so the
// field reads as real air the camera moves through, not a flat sprite backdrop.
// The shift fed to the shader is the camera's per-frame position delta, scaled by
// a small gain and HARD-CAPPED per axis so a fast scrub can never fling the motes
// across the frame (the field stays atmospheric, never a "whoosh").

/** Gain applied to the camera's per-frame translation before it moves the dust. */
export const DUST_CAMERA_GAIN = 2.5;
/** Hard per-axis ceiling (world units) on the dust shift — the anti-fling clamp. */
export const DUST_CAMERA_MAX = 0.08;

export interface DustShiftOptions {
  /** Gain on the raw camera delta (default DUST_CAMERA_GAIN). */
  readonly gain?: number;
  /** Per-axis clamp on the resulting shift (default DUST_CAMERA_MAX). */
  readonly maxPerAxis?: number;
}

/**
 * Map a camera per-frame translation `delta` (world units) to the bounded shift
 * the dust shader parallaxes against. Direction-preserving per axis, gained, then
 * clamped to ±maxPerAxis. A zero delta (camera at rest) yields a zero shift, so a
 * still frame has perfectly still dust — the reaction exists ONLY while the camera
 * actually moves.
 */
export function cameraDustShift(delta: Vec3, options: DustShiftOptions = {}): Vec3 {
  const { gain = DUST_CAMERA_GAIN, maxPerAxis = DUST_CAMERA_MAX } = options;
  return {
    x: clamp(delta.x * gain, -maxPerAxis, maxPerAxis),
    y: clamp(delta.y * gain, -maxPerAxis, maxPerAxis),
    z: clamp(delta.z * gain, -maxPerAxis, maxPerAxis),
  };
}

// ── Evolving reflections ──────────────────────────────────────────────────────
// Asset-free realization of the "reflection env / material response" the pipeline
// calls for (§8): the EXISTING dark backdrop plane catches the EXISTING directed
// three-point rig. Because the rig's colour/intensity are storyboard-driven, the
// specular sheen on the wall EVOLVES across the journey — matte in the black open,
// a soft warm graze as the reveal light blooms, shifting as the light is redirected.
// No HDRI, no env-map texture, no coach floor-copy — just a bounded roughness that
// tracks the rig, so it can never resolve into a gaudy mirror hotspot.

/** Matte roughness at rest — identical to the pre-M5 backdrop, so rig-off == today. */
export const BACKDROP_MATTE_ROUGHNESS = 0.95;
/** Glossiest the wall may ever get — kept well away from a mirror (broad, soft lobe). */
export const BACKDROP_MIN_ROUGHNESS = 0.62;

export interface BackdropSheenOptions {
  /** Roughness when the rig is dark / reduced motion (default BACKDROP_MATTE_ROUGHNESS). */
  readonly matteRoughness?: number;
  /** Glossiest allowed roughness at full rig (default BACKDROP_MIN_ROUGHNESS). */
  readonly minRoughness?: number;
  /** Reduced motion → hold the matte value (no evolving sheen). */
  readonly reduced?: boolean;
}

/**
 * Backdrop roughness as a bounded, monotonic response to the directed rig: a
 * brighter key/rim makes the polished-concrete wall a touch glossier (lower
 * roughness), a dark rig leaves it matte. Always within [minRoughness,
 * matteRoughness] — never a mirror. Under reduced motion it holds the matte value
 * so the environment shows no evolving sheen at all.
 */
export function backdropSheen(
  keyIntensity: number,
  rimIntensity: number,
  options: BackdropSheenOptions = {},
): number {
  const {
    matteRoughness = BACKDROP_MATTE_ROUGHNESS,
    minRoughness = BACKDROP_MIN_ROUGHNESS,
    reduced = false,
  } = options;
  if (reduced) return matteRoughness;
  // Bounded rig response: key leads, rim supports; clamped so it can't overshoot.
  const rig = clamp(keyIntensity * 0.7 + rimIntensity * 0.3, 0, 1);
  return lerp(matteRoughness, minRoughness, rig);
}
