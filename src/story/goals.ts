import type { Chapter, Keyframe, Storyboard } from '@/story/schema';
import { clamp } from '@/lib/math';

/**
 * Goal-conditioned personalization framework (roadmap §M2 — "Personalization
 * framework: early goal selection … storyboard supports goal-conditioned
 * variants so the journey reshapes"; risk mitigation — "variant DELTAS on a
 * shared spine, not separate journeys").
 *
 * The visitor picks what they came for; the film should feel like it was cut for
 * them. Crucially we do NOT fork the narrative — that would be four times the
 * authoring and four times the seams to keep invisible. Instead every goal is a
 * small, uniform TRANSFORM applied on top of the one shared spine: it re-grades
 * the light, re-weights the atmosphere, and re-frames the camera by a few
 * percent. The story beats and the chapter boundaries are identical across
 * goals, so:
 *   - continuity is preserved for free (the same pure transform applied to the
 *     same shared boundary state on both sides yields the same result), and
 *   - the journey still *demonstrably* reshapes (verified in m2-smoke.cjs).
 *
 * M2 delivers the FRAMEWORK and a principled default grade per goal. The deltas
 * are intentionally tuneable — the art director dials exact values against real
 * footage in a later pass; the architecture that carries them is finished now.
 */

/** The four coaching goals the visitor can select early in the journey. */
export type CoachingGoal = 'fat-loss' | 'muscle' | 'recomp' | 'prep';

/** Ordered, canonical list of goals (drives the selector UI + iteration). */
export const COACHING_GOALS: readonly CoachingGoal[] = [
  'fat-loss',
  'muscle',
  'recomp',
  'prep',
] as const;

/**
 * A goal grade: multiplicative/additive deltas applied UNIFORMLY to every
 * keyframe of the shared spine. Values near 1.0 (scales) / 0.0 (shifts) are the
 * neutral identity, so `recomp` (the balanced path) barely moves the baseline.
 */
export interface GoalProfile {
  readonly id: CoachingGoal;
  /** Scale on the warm key intensity (contrast/energy of the key light). */
  readonly keyIntensity: number;
  /** Scale on the cool rim intensity (edge separation / severity). */
  readonly rimIntensity: number;
  /** Scale on the soft fill intensity (shadow depth: <1 deepens shadows). */
  readonly fillIntensity: number;
  /** Additive warmth shift on the key color (+ warmer, − cooler). */
  readonly warmth: number;
  /** Scale on fog density (atmosphere: <1 crisper, >1 heavier). */
  readonly fogDensity: number;
  /** Scale on bloom. */
  readonly bloom: number;
  /** Scale on vignette. */
  readonly vignette: number;
  /** Scale on grain. */
  readonly grain: number;
  /** Scale on particle emission (dust/chalk density). */
  readonly particles: number;
  /** Camera tightness about the lookAt point (>1 = closer/tighter framing). */
  readonly framing: number;
}

/**
 * The default grade per goal. A shared spine, four moods:
 *   fat-loss — lighter, airier, cleaner: lifted fill, cooler-clean key, thinner
 *              fog, a touch more bloom, slightly wider framing.
 *   muscle   — warmer, fuller, denser: warm key, heavier atmosphere and dust,
 *              tighter framing (mass reads bigger up close).
 *   recomp   — balanced: the near-neutral baseline (identity-ish).
 *   prep     — hard, cool, contest-ready: deeper shadows (lower fill), lifted
 *              cool rim, crisp air, heavier vignette + grain, tightest framing.
 */
export const GOAL_PROFILES: Readonly<Record<CoachingGoal, GoalProfile>> = {
  'fat-loss': {
    id: 'fat-loss',
    keyIntensity: 1.06,
    rimIntensity: 1.0,
    fillIntensity: 1.12,
    warmth: -0.015,
    fogDensity: 0.82,
    bloom: 1.08,
    vignette: 0.92,
    grain: 0.9,
    particles: 0.9,
    framing: 0.97,
  },
  muscle: {
    id: 'muscle',
    keyIntensity: 1.05,
    rimIntensity: 1.06,
    fillIntensity: 1.0,
    warmth: 0.022,
    fogDensity: 1.12,
    bloom: 1.04,
    vignette: 1.04,
    grain: 1.0,
    particles: 1.16,
    framing: 1.045,
  },
  recomp: {
    id: 'recomp',
    keyIntensity: 1.0,
    rimIntensity: 1.0,
    fillIntensity: 1.0,
    warmth: 0.004,
    fogDensity: 1.0,
    bloom: 1.0,
    vignette: 1.0,
    grain: 1.0,
    particles: 1.0,
    framing: 1.0,
  },
  prep: {
    id: 'prep',
    keyIntensity: 0.95,
    rimIntensity: 1.18,
    fillIntensity: 0.82,
    warmth: -0.03,
    fogDensity: 0.78,
    bloom: 0.96,
    vignette: 1.12,
    grain: 1.15,
    particles: 1.05,
    framing: 1.06,
  },
};

/** Intensities may exceed 1 (the key peaks at 1.28); clamp only to a sane ceiling. */
const clampIntensity = (v: number): number => clamp(v, 0, 8);

/**
 * Apply a goal grade to a single keyframe. Pure; returns a NEW keyframe and
 * never mutates the shared spine. Timing (`at`), easing, photo layer, and camera
 * lookAt/fov are preserved — a goal re-grades and re-frames the SAME beat; it
 * does not retime or re-author it (that is what keeps the spine shared and the
 * seams continuous).
 */
export function applyGoalToKeyframe(kf: Keyframe, p: GoalProfile): Keyframe {
  const key = kf.lighting.key;
  const keyColor: [number, number, number] = [
    clamp(key.color[0] + p.warmth, 0, 1),
    key.color[1],
    clamp(key.color[2] - p.warmth, 0, 1),
  ];

  // Tighten/loosen framing about the lookAt point (goal-neutral when framing=1).
  const camZ = kf.camera.lookAt.z + (kf.camera.position.z - kf.camera.lookAt.z) / p.framing;

  return {
    at: kf.at,
    easing: kf.easing,
    camera: {
      position: { x: kf.camera.position.x, y: kf.camera.position.y, z: camZ },
      lookAt: kf.camera.lookAt,
      fov: kf.camera.fov,
    },
    lighting: {
      key: { color: keyColor, intensity: clampIntensity(key.intensity * p.keyIntensity) },
      rim: {
        color: kf.lighting.rim.color,
        intensity: clampIntensity(kf.lighting.rim.intensity * p.rimIntensity),
      },
      fill: {
        color: kf.lighting.fill.color,
        intensity: clampIntensity(kf.lighting.fill.intensity * p.fillIntensity),
      },
    },
    fog: { color: kf.fog.color, density: clamp(kf.fog.density * p.fogDensity, 0, 1) },
    dof: kf.dof,
    particles: {
      emission: clamp(kf.particles.emission * p.particles, 0, 1),
      drift: kf.particles.drift,
    },
    photo: kf.photo,
    post: {
      bloom: clamp(kf.post.bloom * p.bloom, 0, 2),
      vignette: clamp(kf.post.vignette * p.vignette, 0, 1),
      grain: clamp(kf.post.grain * p.grain, 0, 1),
    },
    ...(kf.audio ? { audio: kf.audio } : {}),
  };
}

/** Apply a goal grade to every keyframe of a chapter (range/id/label untouched). */
export function applyGoalToChapter(chapter: Chapter, p: GoalProfile): Chapter {
  return {
    id: chapter.id,
    label: chapter.label,
    range: chapter.range,
    keyframes: chapter.keyframes.map((kf) => applyGoalToKeyframe(kf, p)),
  };
}

/**
 * Apply a goal grade to a whole storyboard. `null` → the neutral shared spine
 * (identity), so first-time visitors who have not chosen yet get the baseline
 * film and choosing a goal is a pure, reversible re-grade.
 */
export function applyGoalToStoryboard(base: Storyboard, goal: CoachingGoal | null): Storyboard {
  if (!goal) return base;
  const profile = GOAL_PROFILES[goal];
  return { chapters: base.chapters.map((c) => applyGoalToChapter(c, profile)) };
}
