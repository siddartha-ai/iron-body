import { smoothstep } from '@/lib/math';
import type { Vec2 } from '@/types';

/**
 * Reveal math (architecture §5 typography; interaction philosophy — "focus-pull-in,
 * never fly-in"). Pure functions so the DOM reveals are testable and share the
 * SAME normalized-progress language as the film.
 *
 * The house rule for type: it resolves by coming into FOCUS — blur clears, the
 * letter-tracking tightens, opacity rises, and a hair of scale settles (a lens
 * pulling focus). Nothing ever flies in from an edge.
 */

export interface RevealParams {
  /** Eased 0..1 progress through the reveal window. */
  t: number;
  /** 0..1 opacity. */
  opacity: number;
  /** Gaussian blur in px (→ 0 as it resolves). */
  blurPx: number;
  /** Extra letter-spacing in em (→ 0 as it resolves). */
  letterSpacingEm: number;
  /** Scale (→ 1 as it resolves; starts slightly larger, like a rack focus). */
  scale: number;
}

export interface FocusPullOptions {
  /** Peak blur at the start of the window. */
  maxBlur?: number;
  /** Peak extra letter-spacing (em) at the start of the window. */
  maxTracking?: number;
  /** Scale at the start of the window (settles to 1). */
  fromScale?: number;
  /** Reduced-motion: drop blur/scale/tracking; keep only a scroll-tied fade. */
  reducedMotion?: boolean;
}

/**
 * A focus-pull-in reveal driven by the global playhead. `progress` is the
 * damped scroll value; `start`/`end` bound the window (both in [0,1]) over which
 * the element resolves. Outside the window it is clamped (fully hidden before,
 * fully resolved after).
 */
export function focusPullIn(
  progress: number,
  start: number,
  end: number,
  options: FocusPullOptions = {},
): RevealParams {
  const { maxBlur = 14, maxTracking = 0.22, fromScale = 1.04, reducedMotion = false } = options;

  const t = smoothstep(start, end, progress);

  if (reducedMotion) {
    // Calm variant: a plain, scroll-tied fade — no blur, scale, or tracking.
    return { t, opacity: t, blurPx: 0, letterSpacingEm: 0, scale: 1 };
  }

  const inv = 1 - t;
  return {
    t,
    opacity: t,
    blurPx: inv * maxBlur,
    letterSpacingEm: inv * maxTracking,
    scale: fromScale + (1 - fromScale) * t,
  };
}

/**
 * A symmetric presence window: rises in [inStart,inEnd], holds, then optionally
 * fades in [outStart,outEnd]. Used for cues that should appear then recede (e.g.
 * the scroll wayfinding once the reveal is underway). Omit the out-window to keep
 * it visible once shown.
 */
export function presenceWindow(
  progress: number,
  inStart: number,
  inEnd: number,
  outStart = 1,
  outEnd = 1,
): number {
  const rise = smoothstep(inStart, inEnd, progress);
  const fall = outStart >= 1 ? 0 : smoothstep(outStart, outEnd, progress);
  return Math.max(0, rise - fall);
}

/**
 * In-world typography parallax (architecture §5 "DOM typography (parallaxed) reads
 * the SAME progress value"; roadmap §M5 "in-world typography polish — parallax,
 * focus-pull"). The missing half of the polish: focus-pull already resolves the
 * type; this gives it a shallow spatial DEPTH so it lives in the room with the
 * subject rather than sitting flat on glass.
 *
 * A tiny, hard-CAPPED offset (px) driven by the shared look vector — the SAME
 * mouse/gyro abstraction the camera and coach already read, so no second input
 * system is introduced. It is a continuous offset around the element's resting
 * position (present the whole time the type is on screen), NOT an entrance
 * translate — the house rule "fade/tracking/blur only, never fly-ins" (§AnimationSystem)
 * is preserved. `depth` scales the effect per role so a headline and its sub-line
 * (or type vs. film) separate in depth. Under reduced motion the offset is exactly
 * zero, so the calm variant is byte-identical to the pre-M5 type.
 */
export interface ParallaxOffsetPx {
  readonly x: number;
  readonly y: number;
}

export interface TypographyParallaxOptions {
  /** Hard cap on the offset magnitude (px). Kept tiny so type never leaves place. */
  readonly maxPx?: number;
  /** Reduced motion → no parallax at all (offset {0,0}). */
  readonly reducedMotion?: boolean;
}

/** Peak parallax offset in px — smaller than a line's leading, so readability holds. */
export const TYPO_PARALLAX_MAX_PX = 10;
/** Depth of the primary display headline (the deepest / most reactive plane). */
export const TYPO_DEPTH_HEADLINE = 1;
/** Depth of a trailing sub-line — shallower, so it separates from the headline. */
export const TYPO_DEPTH_SUB = 0.55;
/** Depth of a chapter's title band (moves as one plane over the film). */
export const TYPO_DEPTH_CHAPTER = 0.7;

export function typographyParallax(
  look: Vec2,
  depth: number,
  options: TypographyParallaxOptions = {},
): ParallaxOffsetPx {
  const { maxPx = TYPO_PARALLAX_MAX_PX, reducedMotion = false } = options;
  if (reducedMotion) return { x: 0, y: 0 };

  // look.y is up in look-space but down in screen px → invert y for natural depth.
  const rx = look.x * depth * maxPx;
  const ry = -look.y * depth * maxPx;

  // Hard-cap the MAGNITUDE (not each axis) so a corner look can't exceed the ceiling.
  const len = Math.hypot(rx, ry);
  if (len <= maxPx || len === 0) return { x: rx, y: ry };
  const s = maxPx / len;
  return { x: rx * s, y: ry * s };
}
