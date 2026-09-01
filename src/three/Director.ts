import type { Keyframe, Storyboard, WorldState } from '@/story/schema';
import { resolveChapter, type ChapterContext } from '@/story/resolve-chapter';
import { IDENTITY_WORLD_STATE } from '@/story/identity-state';
import { getEasing } from '@/story/easing';
import { clamp, inverseLerp, lerp } from '@/lib/math';
import type { Normalized } from '@/types';

/**
 * The Director (architecture §1 Persistent Canvas + Director, §3 Storyboard).
 *
 * Each frame the Director:
 *   1. resolves the current chapter + local progress from global progress,
 *   2. finds the surrounding keyframes,
 *   3. samples every animatable property with the named easing,
 *   4. returns a fully-resolved WorldState.
 *
 * Coordination is one-directional: Director → systems. The systems (camera,
 * lighting, fog, particles, photo, post) consume the WorldState; they never
 * talk to each other. This keeps every part replaceable.
 *
 * M0 SCOPE: the Director is a pure state-sampler. It is NOT yet wired to any
 * R3F systems (there are none in M0), and the storyboard is empty, so it
 * returns the identity world state. The interpolation math is implemented and
 * unit-testable so M1 can author keyframes and see them drive the world with no
 * changes here.
 */
export class Director {
  private storyboard: Storyboard;

  constructor(storyboard: Storyboard) {
    this.storyboard = storyboard;
  }

  /** Swap the storyboard (e.g. goal-conditioned variants in M2). */
  setStoryboard(storyboard: Storyboard): void {
    this.storyboard = storyboard;
  }

  /** Resolve chapter context for a global progress value. */
  resolve(globalProgress: Normalized): ChapterContext {
    return resolveChapter(this.storyboard, globalProgress);
  }

  /**
   * Sample the storyboard at a global progress and return the world state.
   * Empty storyboard → identity state (M0 default).
   */
  sample(globalProgress: Normalized): WorldState {
    const ctx = this.resolve(globalProgress);
    if (!ctx.chapter || ctx.chapter.keyframes.length === 0) {
      return IDENTITY_WORLD_STATE;
    }

    const keyframes = ctx.chapter.keyframes;
    // Single keyframe → return it directly.
    if (keyframes.length === 1) {
      return toWorldState(keyframes[0]!);
    }

    const { from, to, span } = findBracket(keyframes, ctx.localProgress);
    // Local factor between the two bracketing keyframes, eased by `to`'s easing.
    const rawT = clamp(inverseLerp(from.at, to.at, ctx.localProgress), 0, 1);
    const t = getEasing(to.easing)(rawT);
    // `span` reserved for future per-segment behavior (e.g. audio cue timing).
    void span;

    return interpolateKeyframes(from, to, t);
  }
}

/** Find the two keyframes bracketing a local progress value. */
function findBracket(
  keyframes: readonly Keyframe[],
  local: Normalized,
): { from: Keyframe; to: Keyframe; span: number } {
  let from = keyframes[0]!;
  let to = keyframes[keyframes.length - 1]!;
  for (let i = 0; i < keyframes.length - 1; i += 1) {
    const a = keyframes[i]!;
    const b = keyframes[i + 1]!;
    if (local >= a.at && local <= b.at) {
      from = a;
      to = b;
      break;
    }
  }
  return { from, to, span: to.at - from.at };
}

/** Collapse a single keyframe into a WorldState (drops timing/easing/audio). */
function toWorldState(kf: Keyframe): WorldState {
  return {
    camera: kf.camera,
    lighting: kf.lighting,
    fog: kf.fog,
    dof: kf.dof,
    particles: kf.particles,
    photo: kf.photo,
    post: kf.post,
  };
}

type RGB = readonly [number, number, number];
const lerpRgb = (a: RGB, b: RGB, t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

/** Interpolate every animatable property between two keyframes at factor t. */
function interpolateKeyframes(from: Keyframe, to: Keyframe, t: number): WorldState {
  return {
    camera: {
      position: {
        x: lerp(from.camera.position.x, to.camera.position.x, t),
        y: lerp(from.camera.position.y, to.camera.position.y, t),
        z: lerp(from.camera.position.z, to.camera.position.z, t),
      },
      lookAt: {
        x: lerp(from.camera.lookAt.x, to.camera.lookAt.x, t),
        y: lerp(from.camera.lookAt.y, to.camera.lookAt.y, t),
        z: lerp(from.camera.lookAt.z, to.camera.lookAt.z, t),
      },
      fov: lerp(from.camera.fov, to.camera.fov, t),
    },
    lighting: {
      key: {
        color: lerpRgb(from.lighting.key.color, to.lighting.key.color, t),
        intensity: lerp(from.lighting.key.intensity, to.lighting.key.intensity, t),
      },
      rim: {
        color: lerpRgb(from.lighting.rim.color, to.lighting.rim.color, t),
        intensity: lerp(from.lighting.rim.intensity, to.lighting.rim.intensity, t),
      },
      fill: {
        color: lerpRgb(from.lighting.fill.color, to.lighting.fill.color, t),
        intensity: lerp(from.lighting.fill.intensity, to.lighting.fill.intensity, t),
      },
    },
    fog: {
      color: lerpRgb(from.fog.color, to.fog.color, t),
      density: lerp(from.fog.density, to.fog.density, t),
    },
    dof: {
      focusDistance: lerp(from.dof.focusDistance, to.dof.focusDistance, t),
      aperture: lerp(from.dof.aperture, to.dof.aperture, t),
    },
    particles: {
      emission: lerp(from.particles.emission, to.particles.emission, t),
      drift: lerp(from.particles.drift, to.particles.drift, t),
    },
    photo: {
      // Discrete: the active layer switches at the target keyframe.
      activeLayerId: t < 1 ? from.photo.activeLayerId : to.photo.activeLayerId,
      blend: lerp(from.photo.blend, to.photo.blend, t),
      revealMask: lerp(from.photo.revealMask, to.photo.revealMask, t),
    },
    post: {
      bloom: lerp(from.post.bloom, to.post.bloom, t),
      vignette: lerp(from.post.vignette, to.post.vignette, t),
      grain: lerp(from.post.grain, to.post.grain, t),
    },
  };
}
