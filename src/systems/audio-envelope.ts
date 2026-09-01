import { clamp } from '@/lib/math';
import type { ChapterId } from '@/story/schema';

/**
 * Diegetic audio envelope (architecture §4 AudioSystem "reactive/diegetic cues";
 * roadmap M5 L167 "reactive/diegetic audio"; review L74/L92 — the singular
 * concept: "the site is a training session; effort earns the reveal").
 *
 * This is the PURE math that turns the global story signals into the ONE
 * placeholder heartbeat bed's directed target gain. It is framework-free
 * (imports only @/lib/math), so it is node-testable and holds NO audio node,
 * NO React state, and NO Web-Audio graph — the AudioSystem owns those and simply
 * ramps `node.volume` toward whatever this returns. There is exactly ONE audio
 * element and ONE authorized asset (`heartbeat.audio`); this module invents no
 * new sound and no synthetic tone — it only shapes the volume of the sound the
 * visitor explicitly opted into.
 *
 * Why an envelope rather than authored keyframe cues: the schema's
 * `Keyframe.audio` / `WorldState.audio` seam would require editing the locked M0
 * schema + Director and authoring cues across all five chapters. Instead we read
 * the SAME global scroll store the AudioSystem already reads and derive a
 * bounded, smoothed target — the smallest possible change that makes the bed
 * genuinely part of the physical, directed world.
 *
 * DESIGN INVARIANTS (all machine-checked in scripts/m5-audio-smoke.cjs):
 *   - Muted is silent: audioOn=false ⇒ 0 exactly (never any leak).
 *   - Bounded: the result is always within [0, AUDIO_BED_MAX]; AUDIO_BED_MAX is
 *     the pre-M5-Ch4 open level, so the film can NEVER get louder than it already
 *     was — no surprise, no forced audio.
 *   - Backward-compatible resting bed: at rest (velocity 0) with no authored
 *     chapter, the target is byte-identical to the previous inline formula
 *     (`0.5 - 0.35·progress`). All reactivity is ADDITIVE on top of that — so we
 *     enhanced the bed's diegesis without regressing its established behaviour.
 *   - Continuous, not triggered: this returns a level to be SMOOTHED by the
 *     existing ramp; it never asks anything to (re)play. No per-frame allocation.
 */

/** The loud, close heartbeat level in the dark open (pre-M5-Ch4 literal). */
export const AUDIO_BED_BASE_OPEN = 0.5;
/** How far the bed recedes across the whole film as it opens up (pre-M5 literal). */
export const AUDIO_BED_RECEDE = 0.35;
/**
 * Hard ceiling on the directed bed. Equal to the open level, so the reactive
 * terms below can shape the bed WITHIN the established loudness but can never
 * push it past what the film already reached — audio stays restrained.
 */
export const AUDIO_BED_MAX = 0.5;

/**
 * Maximum lift the bed gains while the visitor is actively scrolling — "the body
 * works, the pulse lifts." Small by design: effort colours the bed, it does not
 * dominate it, and the whole result is clamped + ramp-smoothed downstream.
 */
export const AUDIO_EFFORT_GAIN = 0.12;
/**
 * Scroll-velocity magnitude (from the scroll store's low-passed, signed
 * `velocity`) at which the effort term saturates. A saturation reference only:
 * because the effort contribution is small, clamped, and smoothed, the exact
 * value is a feel knob to confirm on-device, never a safety concern.
 */
export const AUDIO_VELOCITY_REF = 0.5;

/**
 * A gentle per-chapter baseline so the bed BREATHES with the narrative rather
 * than only tracking a monotonic scroll fade — the "responds to chapter
 * transitions / story progression" path the spec authorises. Offsets are tiny
 * and bounded; the final value is always clamped to [0, AUDIO_BED_MAX].
 *
 *   arrival        0.00  the dark open is already carried by the high base at
 *                        low progress (bookend A).
 *   discipline    +0.02  the grind begins — a touch more present.
 *   transformation+0.06  the effort chapter / the build — most present.
 *   legacy        -0.06  calm, reflective proof — recedes, room to breathe.
 *   decision      +0.04  intimate, direct-gaze close — leans back in, bookending
 *                        the arrival's closeness (architecture: Ch5 reprises Ch1).
 */
export const CHAPTER_BED_OFFSET: Record<ChapterId, number> = {
  arrival: 0.0,
  discipline: 0.02,
  transformation: 0.06,
  legacy: -0.06,
  decision: 0.04,
};

/** The global signals the envelope reads (all already in the scroll/app stores). */
export interface AudioBedInput {
  /** Whether the visitor has explicitly enabled sound (muted by default). */
  readonly audioOn: boolean;
  /** Damped global scroll progress 0..1 (the playhead). */
  readonly progress: number;
  /** Signed, low-passed scroll velocity from the scroll store (effort signal). */
  readonly velocity: number;
  /** The chapter the playhead is within, or null before authoring/at rest. */
  readonly chapter: ChapterId | null;
}

/**
 * The resting/base bed level for a given progress — the pre-M5-Ch4 directed
 * curve, preserved exactly. Exposed so the smoke can assert the reactive path is
 * a strict superset of the established behaviour.
 */
export function baseBedGain(progress: number): number {
  return clamp(AUDIO_BED_BASE_OPEN - AUDIO_BED_RECEDE * clamp(progress, 0, 1), 0, 1);
}

/** The additive effort contribution from active scrolling (0 at rest). */
export function effortGain(velocity: number): number {
  const magnitude = clamp(Math.abs(velocity) / AUDIO_VELOCITY_REF, 0, 1);
  return magnitude * AUDIO_EFFORT_GAIN;
}

/** The narrative baseline offset for a chapter (0 when unauthored/unknown). */
export function chapterOffset(chapter: ChapterId | null): number {
  if (chapter === null) return 0;
  return CHAPTER_BED_OFFSET[chapter] ?? 0;
}

/**
 * Compute the DIRECTED TARGET gain for the ambient heartbeat bed. The AudioSystem
 * ramps `node.volume` toward this each frame (existing smoothing), so a continuous
 * signal shapes a continuous level — never a retriggered playback.
 *
 * Muted ⇒ 0. Otherwise: the preserved base arc + a small effort lift + a small
 * chapter baseline, all clamped to [0, AUDIO_BED_MAX]. Never throws, never NaN,
 * always in-bounds — a corrupt signal fails safe to silence (see the guard below).
 */
export function computeAudioBedGain(input: AudioBedInput): number {
  if (!input.audioOn) return 0;
  const base = baseBedGain(input.progress);
  const effort = effortGain(input.velocity);
  const offset = chapterOffset(input.chapter);
  const target = base + effort + offset;
  // A non-finite scroll signal should never occur (the store's progress/velocity
  // are always finite), but a bad frame must never reach node.volume: setting an
  // <audio> element's volume to NaN THROWS, and a corrupt signal must never scream.
  // `clamp` is built on Math.min/max, which propagate NaN rather than clamp it, so
  // we guard here and fail safe to silence (0 is always a valid, finite volume).
  if (!Number.isFinite(target)) return 0;
  return clamp(target, 0, AUDIO_BED_MAX);
}
