import type { EasingName } from '@/story/easing';
import type { Normalized, Vec3 } from '@/types';

/**
 * Storyboard schema (architecture §3 — "The Director & Storyboard Data Model").
 *
 * The film is described as DATA, not code. This module defines the *types* of
 * that data — the contract the Director samples each frame. M0 provides the
 * schema and an empty, valid storyboard; authoring real chapters/keyframes is
 * M1+ (and is explicitly out of scope for the M0 foundation).
 *
 * Every animatable world property is keyframed against global progress and
 * interpolated with a named easing from the registry.
 */

/** Camera state at a keyframe: a point on the motivated dolly/truck spline. */
export interface CameraKeyframe {
  readonly position: Vec3;
  readonly lookAt: Vec3;
  /** Vertical field of view (degrees). */
  readonly fov: number;
}

/** A single light rig's state (warm key / cool rim / soft fill). */
export interface LightState {
  /** Linear-space RGB, each channel 0..1. */
  readonly color: readonly [number, number, number];
  readonly intensity: number;
}

/** Lighting rig state at a keyframe. */
export interface LightingKeyframe {
  readonly key: LightState;
  readonly rim: LightState;
  readonly fill: LightState;
}

/** Atmospheric fog at a keyframe. */
export interface FogKeyframe {
  readonly color: readonly [number, number, number];
  readonly density: number;
}

/** Depth-of-field at a keyframe (rack-focus is interpolating these). */
export interface DofKeyframe {
  /** Focus distance in world units. */
  readonly focusDistance: number;
  /** Aperture (higher = shallower depth of field). */
  readonly aperture: number;
}

/** Particle system parameters at a keyframe. */
export interface ParticleKeyframe {
  /** Fraction of the tier's particle budget to emit, 0..1. */
  readonly emission: Normalized;
  /** Drift velocity scalar. */
  readonly drift: number;
}

/** Which PhotoLayer(s) are active and their blend at a keyframe. */
export interface PhotoKeyframe {
  /** Id of the active PhotoLayer set (see content manifest). Empty = none. */
  readonly activeLayerId: string;
  /** Cross-dissolve amount to the next layer, 0..1 (e.g. Ch3 transformation). */
  readonly blend: Normalized;
  /** Traveling reveal light-mask position, 0..1 (Scene 1 fragment reveal). */
  readonly revealMask: Normalized;
}

/** Post-processing intensities at a keyframe. */
export interface PostKeyframe {
  readonly bloom: number;
  readonly vignette: number;
  readonly grain: number;
}

/** An audio cue triggered at (or interpolated toward) a keyframe. */
export interface AudioCue {
  /** Logical cue id resolved by the AudioSystem (heartbeat, bass, breath…). */
  readonly cueId: string;
  readonly volume: Normalized;
}

/**
 * A keyframe binds a local progress position (0..1 within its chapter) to a
 * complete world-state snapshot and the easing used to approach it.
 */
export interface Keyframe {
  /** Position within the owning chapter, 0..1. */
  readonly at: Normalized;
  /** Easing used when interpolating INTO this keyframe from the previous one. */
  readonly easing: EasingName;
  readonly camera: CameraKeyframe;
  readonly lighting: LightingKeyframe;
  readonly fog: FogKeyframe;
  readonly dof: DofKeyframe;
  readonly particles: ParticleKeyframe;
  readonly photo: PhotoKeyframe;
  readonly post: PostKeyframe;
  readonly audio?: readonly AudioCue[];
}

/** Stable chapter identifiers for the five-chapter journey. */
export type ChapterId = 'arrival' | 'discipline' | 'transformation' | 'legacy' | 'decision';

/**
 * A chapter owns a contiguous [start, end] range of GLOBAL progress and holds
 * the keyframes (in local 0..1 space) that describe it.
 */
export interface Chapter {
  readonly id: ChapterId;
  readonly label: string;
  /** Global progress range this chapter occupies; ranges are contiguous. */
  readonly range: readonly [Normalized, Normalized];
  /** Keyframes ordered by `at`; must span at least [0..1] to be complete. */
  readonly keyframes: readonly Keyframe[];
}

/** The whole film. */
export interface Storyboard {
  readonly chapters: readonly Chapter[];
}

/** A fully-resolved world state for a given global progress (Director output). */
export interface WorldState {
  readonly camera: CameraKeyframe;
  readonly lighting: LightingKeyframe;
  readonly fog: FogKeyframe;
  readonly dof: DofKeyframe;
  readonly particles: ParticleKeyframe;
  readonly photo: PhotoKeyframe;
  readonly post: PostKeyframe;
}
