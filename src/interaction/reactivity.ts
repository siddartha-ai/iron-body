import { clamp, smoothstep } from '@/lib/math';
import type { Vec2 } from '@/types';

/**
 * Interaction reactivity math (roadmap §M5 — "Interaction & Motion Polish",
 * chunk 1: "Physical interaction + input reactivity").
 *
 * PURE + node-testable on purpose — exactly like M4 pulled `validate-application`
 * / `express-cta` out of their DOM so an offline smoke can prove the contract.
 * This module holds the ONLY parts of M5 chunk 1 that can be verified without a
 * browser: the coach-reactivity CAP (and the derivation that proves it is honored),
 * and the magnetic-pull geometry. It imports no DOM/React/three — only `@/lib/math`
 * (so we never duplicate `clamp`/`smoothstep`) and the shared `Vec2` type.
 *
 * The two consumers — `use-magnetic` (DOM) and the PhotoLayer coach (canvas) — call
 * these helpers and add ONLY the per-frame `damp()` (weight/inertia) around them.
 * All feel here is intentionally restrained: every constant is justified against the
 * awwwards-review's creative-subtraction gate and R7 ("coach reactivity → uncanny").
 */

/* ─────────────────────────── Coach reactivity cap ─────────────────────────── */

/**
 * The hard ceiling on how far the coach's look-driven parallax may displace the
 * subject plane, as a fraction of the plane's reference dimension. The roadmap
 * mandates a "2–3% cap (no uncanny)"; this is the TOP of that band — the maximum
 * that is ever allowed. R7's mitigation is "plane-tilt/parallax, not literal
 * head-turn," which is exactly what the PhotoLayer vertex shader does with `uLook`.
 */
export const COACH_REACTIVITY_CAP = 0.03;

/**
 * The value we actually TUNE to — inside the band with margin (2.8%), so the coach
 * never sits exactly on the 3% boundary. `COACH_MAX_LOOK` is derived from this, and
 * the smoke asserts the resulting displacement stays ≤ `COACH_REACTIVITY_CAP`.
 */
export const COACH_REACTIVITY_TARGET = 0.028;

/**
 * Mirrors of the PhotoLayer material/shader constants that convert a look value
 * into world-space plane displacement (see `createPhotoLayerMaterial` `uParallax`
 * and `photo-layer.vert`). Kept here as named constants so the cap is DERIVED, not
 * magic — and so the smoke can prove the derivation matches the shader math:
 *
 *   displacement = look · uParallax · (0.4 + depth)      // vertex shader, x-axis
 *
 * with depth ∈ [0,1] the near/far term, so the worst-case multiplier is at depth=1.
 */
export const COACH_PLANE_HEIGHT = 4.2; // PLANE_HEIGHT in photo-layer.tsx
export const COACH_PARALLAX_WORLD = 0.12; // uParallax in materials/index.ts
export const COACH_DEPTH_MAX_MULT = 1.4; // (0.4 + depthMax=1.0), the binding case

/** World-space plane displacement per unit of (capped) look, worst case. */
export const COACH_LOOK_TO_DISP = COACH_PARALLAX_WORLD * COACH_DEPTH_MAX_MULT; // 0.168

/**
 * The maximum look MAGNITUDE the coach may react to. Derived so the worst-case
 * displacement equals `COACH_REACTIVITY_TARGET` of the plane height:
 *
 *   maxLook · COACH_LOOK_TO_DISP / COACH_PLANE_HEIGHT = COACH_REACTIVITY_TARGET
 *
 * Below this magnitude the coach responds 1:1 (full, honest responsiveness for
 * normal pointer positions); only extreme corners are clamped, guaranteeing the cap.
 */
export const COACH_MAX_LOOK = (COACH_REACTIVITY_TARGET * COACH_PLANE_HEIGHT) / COACH_LOOK_TO_DISP; // 0.7

/**
 * Damping rate (per second, exponential) for the coach's reactive look. Lower than
 * the camera's (8) so the coach carries slightly MORE weight — he "notices" you and
 * turns with inertia, never snapping. Used by the PhotoLayer with `@/lib/math` `damp`.
 */
export const COACH_LOOK_LAMBDA = 5;

/**
 * Damping rate (per second) for the DOM cursor-light glow as it follows the look
 * vector. Gives the carried light MASS (it trails your hand slightly) while staying
 * snappy enough to never feel laggy — mirroring the in-canvas cursor point-light,
 * which already damps its position, so DOM and canvas light move in lockstep.
 */
export const CURSOR_LIGHT_LAMBDA = 9;

/**
 * Euclidean-clamp a 2D vector's LENGTH to `max` (direction preserved). Vectors
 * already within `max` pass through unchanged, so small motions stay perfectly 1:1.
 */
export function clampMagnitude(v: Vec2, max: number): Vec2 {
  const lenSq = v.x * v.x + v.y * v.y;
  const maxSq = max * max;
  if (lenSq <= maxSq || lenSq === 0) return { x: v.x, y: v.y };
  const scale = max / Math.sqrt(lenSq);
  return { x: v.x * scale, y: v.y * scale };
}

/**
 * The look the coach is allowed to react to: the raw look with its magnitude
 * clamped to `COACH_MAX_LOOK`. This is the single guarantee that the plane
 * displacement can never exceed the cap, on either axis.
 */
export function capCoachLook(look: Vec2): Vec2 {
  return clampMagnitude(look, COACH_MAX_LOOK);
}

/**
 * The resulting worst-case displacement FRACTION (of plane height) for a given raw
 * look, after capping — what the smoke asserts is ≤ `COACH_REACTIVITY_CAP`. Passing
 * `capped=false` returns the UNCAPPED fraction, used by the smoke to prove the cap
 * is doing real work (an uncapped magnitude-1 look would exceed the cap).
 */
export function coachDisplacementFraction(look: Vec2, capped = true): number {
  const v = capped ? capCoachLook(look) : look;
  const mag = Math.sqrt(v.x * v.x + v.y * v.y);
  return (mag * COACH_LOOK_TO_DISP) / COACH_PLANE_HEIGHT;
}

/* ───────────────────────────── Magnetic buttons ───────────────────────────── */

/**
 * The radius (px, in viewport space) around a button's center within which the
 * pointer begins to "pull" it. Comfortably larger than a pill button so the pull
 * eases in before the cursor arrives, but local enough that it never feels global.
 */
export const MAGNETIC_RADIUS_PX = 120;

/**
 * The MAXIMUM pull, in px. Deliberately tiny and — critically — smaller than the
 * primary CTA's padding, so the button leans toward the cursor without the label
 * ever sliding out from under it. This is the usability inversion of the review's
 * "magnetic buttons hurt usability": the target moves TOWARD the pointer (Fitts's
 * law aid), never away, and never far enough to escape.
 */
export const MAGNETIC_MAX_PULL_PX = 6;

/**
 * Damping rate (per second) for the magnetic pull — how heavily the button chases
 * the pointer. Snappier than the coach (this is a light object you can flick) but
 * still eased, so it reads as sprung metal, not a rigid snap.
 */
export const MAGNETIC_LAMBDA = 12;

/**
 * Pure magnetic geometry: given the pointer and the button center (both viewport
 * px), return the TARGET offset the button should ease toward. Outside the radius
 * the target is {0,0} (button rests home). Inside, the pull grows with a smoothstep
 * on proximity (0 at the rim → full at center) toward the pointer, and its length
 * is hard-clamped to `MAGNETIC_MAX_PULL_PX`. The offset always points TOWARD the
 * pointer, so the button can only move to meet the cursor.
 */
export function magneticTarget(
  pointer: Vec2,
  center: Vec2,
  radius: number = MAGNETIC_RADIUS_PX,
  maxPull: number = MAGNETIC_MAX_PULL_PX,
): Vec2 {
  const dx = pointer.x - center.x;
  const dy = pointer.y - center.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0 || dist >= radius) return { x: 0, y: 0 };
  // Proximity 0 at the rim → 1 at the center (closer pointer = stronger pull).
  const proximity = smoothstep(radius, 0, dist);
  const pull = clamp(proximity, 0, 1) * maxPull;
  // Unit direction toward the pointer, scaled by the (capped) pull.
  return { x: (dx / dist) * pull, y: (dy / dist) * pull };
}

/**
 * Convert the normalized, center-origin look vector (each axis ~[-1..1], y up —
 * the shared input abstraction) into viewport pixel coordinates. This is how the
 * magnetic hook derives the pointer position from the EXISTING `look` store instead
 * of attaching its own second `pointermove` listener (no second input system).
 */
export function lookToViewportPx(look: Vec2, viewportW: number, viewportH: number): Vec2 {
  return {
    x: (look.x * 0.5 + 0.5) * viewportW,
    y: (-look.y * 0.5 + 0.5) * viewportH,
  };
}
