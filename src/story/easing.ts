import { clamp } from '@/lib/math';

/**
 * Bespoke easing registry (architecture §3 "one easing registry", §13 motion
 * philosophy; roadmap §M5 "bespoke easing library applied consistently").
 *
 * The visual language forbids default easing. These are the heavy, weighted,
 * "vault door / car door" curves. Storyboard keyframes reference an easing by
 * NAME (an `EasingName`); the Director resolves the function from this registry.
 *
 * ── M5 Chunk 3 — ONE SOURCE OF TRUTH ─────────────────────────────────────────
 * Each bespoke cubic curve is defined EXACTLY ONCE, by its four control points
 * (`CUBIC_POINTS`). Both the runtime `EasingFn` (compiled via `cubicBezier`) AND
 * the CSS `cubic-bezier(...)` string (via `toCssCubicBezier`) are derived from
 * those same numbers — so the film (JS), the CSS transitions (theme tokens →
 * `--ease-*`), and any future consumer can never drift apart. The scroll curve
 * Lenis consumes (`atlasScroll`) lives here too: after this chunk NO bespoke curve
 * is authored inline anywhere else in the tree (the registry's founding promise —
 * "prevents scattering magic cubic-beziers" — is now actually kept).
 *
 * This chunk changes NO curve's numbers, NO curve's output, and adds NO new
 * curve, spring, or overshoot (the language is weight, not bounce — see the motion
 * philosophy, "heavy easing, not springy"; none is specified, so none exists). It
 * only consolidates the existing, already-consumed curves into this single home
 * and lets the CSS side derive from it instead of re-typing the control points.
 *
 * Each easing maps a normalized input t ∈ [0,1] → eased output (usually [0,1]).
 */

export type EasingFn = (t: number) => number;

/** Cubic-bezier easing generator (P0=0,0 and P3=1,1 fixed; supply P1,P2). */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): EasingFn {
  // Newton-Raphson solve for t given x, then evaluate y. Sufficient precision
  // for animation; no external dependency.
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDerivX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  const solveX = (x: number): number => {
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const xEst = sampleX(t) - x;
      if (Math.abs(xEst) < 1e-6) return t;
      const d = sampleDerivX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= xEst / d;
    }
    // Bisection fallback.
    let lo = 0;
    let hi = 1;
    let mid = x;
    while (lo < hi) {
      const xEst = sampleX(mid);
      if (Math.abs(xEst - x) < 1e-6) break;
      if (xEst < x) lo = mid;
      else hi = mid;
      mid = (lo + hi) / 2;
    }
    return mid;
  };

  return (t: number) => sampleY(solveX(clamp(t)));
}

/**
 * The inner control points (P1,P2) of each bespoke cubic curve — THE definition.
 * `EASINGS` compiles these into runtime functions; `toCssCubicBezier` emits the
 * identical CSS string from the very same numbers. Edit a curve here and the film,
 * the CSS custom properties, and the theme token all move together.
 */
const CUBIC_POINTS = {
  /** Signature ATLAS move: long, slow, weighted ease-out with a settle (cinema-dolly weight). */
  atlasOut: [0.16, 1, 0.3, 1],
  /** Symmetric heavy ease-in-out (vault door opening and closing). */
  atlasInOut: [0.76, 0, 0.24, 1],
  /** Gentle settle for typography reveals (fade/tracking, never fly-in). */
  atlasSettle: [0.22, 1, 0.36, 1],
  /** Slow, deliberate build for the reveal (weight before the payoff). */
  atlasReveal: [0.65, 0.05, 0.36, 1],
  /** Anticipation-free ease-in for elements receding into shadow. */
  atlasIn: [0.5, 0, 0.75, 0],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Names of the bespoke cubic curves (the curves that have a CSS `cubic-bezier()` form). */
export type CubicEasingName = keyof typeof CUBIC_POINTS;

/** Compile a control-point tuple into an `EasingFn` (keeps `EASINGS` DRY). */
const bezier = (p: readonly [number, number, number, number]): EasingFn =>
  cubicBezier(p[0], p[1], p[2], p[3]);

export const EASINGS = {
  /** Pure linear — for constant-rate elements (rare). */
  linear: (t: number) => clamp(t),
  atlasOut: bezier(CUBIC_POINTS.atlasOut),
  atlasInOut: bezier(CUBIC_POINTS.atlasInOut),
  atlasSettle: bezier(CUBIC_POINTS.atlasSettle),
  atlasReveal: bezier(CUBIC_POINTS.atlasReveal),
  atlasIn: bezier(CUBIC_POINTS.atlasIn),
} as const satisfies Record<string, EasingFn>;

export type EasingName = keyof typeof EASINGS;

/** Resolve an easing function by name (used by the Director). */
export function getEasing(name: EasingName): EasingFn {
  return EASINGS[name];
}

/**
 * Emit the CSS `cubic-bezier(...)` string for a bespoke curve, from the SAME
 * control points that build its runtime `EasingFn`. This is what lets the theme
 * easing tokens (→ the `--ease-*` custom properties → every CSS transition) stay
 * in lockstep with the film's easing without re-typing the numbers. Formatting
 * (`, ` separators, no trailing zeros) matches the `--ease-*` declarations in
 * globals.css exactly, so the CSS mirror is byte-for-byte the registry's output.
 */
export function toCssCubicBezier(name: CubicEasingName): string {
  const [x1, y1, x2, y2] = CUBIC_POINTS[name];
  return `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`;
}

/**
 * Scroll-smoothing ease-out consumed by Lenis (architecture §2 "Lenis is the
 * single scroll authority"). An expo-out: hard authority off the top, then a long
 * asymptotic settle — the dolly tail. It is NOT a keyframe easing (it never
 * brackets two world states), so it is exported on its own rather than joining the
 * `EASINGS` keyframe map — but it lives HERE so the registry owns EVERY bespoke
 * curve in the codebase (none is authored inline anymore).
 *
 * Behaviour is byte-identical to the curve Lenis used before M5 Chunk 3; only its
 * HOME moved (from an inline const in lenis-config into this one registry), so the
 * locked M2 scroll pacing is unchanged.
 */
export const atlasScroll: EasingFn = (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t));
