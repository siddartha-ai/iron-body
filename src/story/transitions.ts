import type { AudioCue, Keyframe, WorldState } from '@/story/schema';
import type { EasingName } from '@/story/easing';
import type { Normalized } from '@/types';

/**
 * Invisible-transition system (roadmap §M2 — "invisible transition system
 * (fog/bloom/dark match-cuts)"; architecture §6 — "seamless handoffs occur
 * inside dark/fog/bloom moments").
 *
 * The persistent-canvas model means NOTHING mounts or unmounts at a chapter
 * boundary — the Director just keeps sampling a single continuous timeline. So a
 * "seamless transition" stops being an animation problem and becomes a
 * DATA-CONTINUITY guarantee: if the last keyframe of chapter N and the first
 * keyframe of chapter N+1 describe the *same* world-state at the shared boundary
 * progress, the interpolation is C0-continuous and the seam is physically
 * invisible (verified by scripts/m2-smoke.cjs).
 *
 * This module is the single source of truth for those shared BOUNDARY STATES.
 * Both chapters on either side of a boundary import the same constant and use it
 * as their touching keyframe, so continuity can never silently drift as the
 * chapters are edited. Each boundary is composed as a cinematic "breath" —
 * fog/bloom lift a touch and the light hardens or warms — so the cut is not just
 * mathematically seamless but *motivated*, hidden inside atmosphere the way a
 * film dissolves through smoke rather than hard-cutting.
 *
 * NOTE: these are M2 SPINE states (camera / light / atmosphere). The per-chapter
 * cinematic CONTENT and mechanics (Ch2 scroll-scrubbed training, Ch3 two-layer
 * dissolve, Ch4 client stories, Ch5 direct-gaze close) are authored in M3; the
 * placeholder `coach-hero` layer backs every chapter until real assets arrive
 * (M7). Keeping the boundaries here means M3 can reshape chapter interiors
 * without ever risking the seams.
 */

/**
 * Wrap a full WorldState into a Keyframe at a local position with a named
 * easing. Keeps chapter authoring declarative and guarantees a shared boundary
 * state is used byte-for-byte on both sides of a seam (continuity by
 * construction, not by hand-copying numbers).
 */
export function keyframeAt(
  at: Normalized,
  easing: EasingName,
  state: WorldState,
  audio?: readonly AudioCue[],
): Keyframe {
  return {
    at,
    easing,
    camera: state.camera,
    lighting: state.lighting,
    fog: state.fog,
    dof: state.dof,
    particles: state.particles,
    photo: state.photo,
    post: state.post,
    ...(audio ? { audio } : {}),
  };
}

/**
 * BOUNDARY 0 — Arrival → Discipline (global 0.20).
 *
 * This MUST equal Arrival's final beat (Scene 7 in chapters/arrival.ts) exactly,
 * because arrival.ts is a LOCKED M1 file and cannot change. The Arrival ends
 * "calm and alive"; Discipline opens from precisely that frame, so the viewer
 * never feels a chapter click over — they simply lean in and the air tightens.
 */
export const ARRIVAL_EXIT: WorldState = {
  camera: { position: { x: 0, y: 0.03, z: 4.9 }, lookAt: { x: 0, y: 0.06, z: 0 }, fov: 40 },
  lighting: {
    key: { color: [1, 0.85, 0.66], intensity: 1.28 },
    rim: { color: [0.55, 0.73, 1], intensity: 0.72 },
    fill: { color: [0.5, 0.5, 0.55], intensity: 0.2 },
  },
  fog: { color: [0.02, 0.022, 0.032], density: 0.15 },
  dof: { focusDistance: 4.9, aperture: 1.4 },
  particles: { emission: 0.48, drift: 0.4 },
  photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
  post: { bloom: 0.48, vignette: 0.46, grain: 0.06 },
};

/**
 * BOUNDARY 1 — Discipline → Transformation (global 0.42).
 *
 * The grind at its most severe, right before it pays off: the warm key hardens
 * and cools a shade, the cool rim lifts to carve tension, chalk/sweat dust
 * thickens, and fog swells into a breath. The seam is buried in that swell.
 */
export const DISCIPLINE_TRANSFORM: WorldState = {
  camera: { position: { x: 0.04, y: 0.02, z: 4.5 }, lookAt: { x: 0.01, y: 0.05, z: 0 }, fov: 38 },
  lighting: {
    key: { color: [1, 0.83, 0.62], intensity: 1.14 },
    rim: { color: [0.5, 0.68, 1], intensity: 0.92 },
    fill: { color: [0.48, 0.5, 0.56], intensity: 0.16 },
  },
  fog: { color: [0.02, 0.022, 0.03], density: 0.26 },
  dof: { focusDistance: 4.5, aperture: 1.8 },
  particles: { emission: 0.62, drift: 0.5 },
  photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
  post: { bloom: 0.52, vignette: 0.52, grain: 0.075 },
};

/**
 * BOUNDARY 2 — Transformation → Legacy (global 0.66).
 *
 * The change has landed. Warmth returns, the air clears, the frame opens up and
 * pulls back to a statelier, resolved composition — the exhale after the effort.
 */
export const TRANSFORM_LEGACY: WorldState = {
  camera: { position: { x: 0, y: 0.05, z: 5.35 }, lookAt: { x: 0, y: 0.08, z: 0 }, fov: 42 },
  lighting: {
    key: { color: [1, 0.86, 0.68], intensity: 1.32 },
    rim: { color: [0.56, 0.72, 1], intensity: 0.64 },
    fill: { color: [0.5, 0.5, 0.55], intensity: 0.24 },
  },
  fog: { color: [0.02, 0.022, 0.032], density: 0.16 },
  dof: { focusDistance: 5.35, aperture: 1.35 },
  particles: { emission: 0.4, drift: 0.34 },
  photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
  post: { bloom: 0.5, vignette: 0.44, grain: 0.058 },
};

/**
 * BOUNDARY 3 — Legacy → Decision (global 0.85).
 *
 * Stately becomes intimate: the camera settles closer to the eyeline, fog holds
 * low and quiet, the grade calms — preparing the direct, unhurried address that
 * the Decision chapter delivers (the single ask, bookending the Arrival).
 */
export const LEGACY_DECISION: WorldState = {
  camera: { position: { x: 0, y: 0.06, z: 4.6 }, lookAt: { x: 0, y: 0.11, z: 0 }, fov: 39 },
  lighting: {
    key: { color: [1, 0.85, 0.67], intensity: 1.24 },
    rim: { color: [0.55, 0.72, 1], intensity: 0.7 },
    fill: { color: [0.5, 0.5, 0.55], intensity: 0.22 },
  },
  fog: { color: [0.02, 0.022, 0.032], density: 0.17 },
  dof: { focusDistance: 4.5, aperture: 1.5 },
  particles: { emission: 0.42, drift: 0.36 },
  photo: { activeLayerId: 'coach-hero', blend: 1, revealMask: 1 },
  post: { bloom: 0.46, vignette: 0.48, grain: 0.06 },
};
