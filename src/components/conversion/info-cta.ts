import type { ConversionIntent } from '@/stores/conversion-store';
import type { ChapterId } from '@/story/schema';

/**
 * Information-surface trigger policy (roadmap §M4 — "Rational-brain content: clear
 * program breakdown, process ('what happens after you apply'), and pricing/positioning
 * — accessible without the full journey"; acceptance — "program/pricing/process are
 * findable"; Awwwards review §3.3/§4.2/§6.5 — "a ready-to-buy visitor literally cannot
 * find out what they'd be buying … how does anyone find programs … without scrubbing
 * the whole film"). Chunk 6.
 *
 * PURE + node-testable on purpose, exactly like the chunk-5 `express-cta` module. The
 * trigger itself (`conversion-info-trigger.tsx`) and the surface body
 * (`conversion-info-panel.tsx`) are DOM/React and can only be checked in a browser, so
 * the two decisions that CAN be tested offline live here as a constant + a pure
 * function:
 *
 *   1. WHICH intent the trigger opens (`INFO_INTENT`), so the smoke can drive the real
 *      `useConversionStore` with it and prove it opens the EXISTING surface with the
 *      'info' intent — no new flow, no competing modal; and
 *   2. WHEN the trigger is offered (`shouldShowInfoTrigger`), so the "findable at any
 *      point" rule is an exhaustively-tested contract, not a truth buried in JSX.
 *
 * It invents no CTAs and adds no flow: it names the one intent the spec calls for and
 * the moments the trigger is offered. Copy lives in `content/conversion` (architecture
 * §10); this module is behaviour only, so it holds no strings.
 */

/**
 * The information trigger opens the EXISTING conversion surface with the 'info' intent
 * — the rational-brain program/process/pricing surface (chunk 6). The 'info' intent
 * already exists in the store (chunk 1) and already resolves a header via
 * `headerForIntent('info')` (chunk 2); this is the visible trigger that finally opens
 * it, not a new surface.
 */
export const INFO_INTENT: ConversionIntent = 'info';

/**
 * Whether the information trigger should be visible + interactive at this moment.
 *
 * The rational brain wants the facts BEFORE it decides, so the trigger is findable
 * across the body of the film — the same chapter-aware policy the chunk-5 express dock
 * uses (via the EXISTING `useActiveChapter` read-model — no new scroll system):
 *
 *  - Hidden until the arrival reveal has resolved (`introComplete`), so it never
 *    competes with the goosebump moment — the deference every chrome overlay shows.
 *  - Present across Discipline → Transformation → Legacy: "accessible without the full
 *    journey" / "findable" — a rational visitor can pull the program/process/pricing
 *    at any of those moments instead of scrubbing to the end.
 *  - Retires in the Decision chapter, where the typographic ask elevates the ever-
 *    present "Begin" pill as the ONE calm, confident close (roadmap §M3). Stepping
 *    aside there mirrors the express dock and the M2 escape control, so nothing
 *    competes with the single close.
 *
 * `activeId === null` (before the first scroll sample) is treated as not-yet-shown.
 */
export function shouldShowInfoTrigger(introComplete: boolean, activeId: ChapterId | null): boolean {
  return introComplete && activeId !== null && activeId !== 'decision';
}
