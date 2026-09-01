import type { ConversionIntent } from '@/stores/conversion-store';
import type { ChapterId } from '@/story/schema';

/**
 * Express / multi-moment CTA policy (roadmap §M4 — tasks: "Persistent + express CTA
 * everywhere; high-intent 'Apply/Book' reachable without finishing the film";
 * acceptance: "convert within seconds at any point; high-intent users have a
 * skip-to-apply path; not-ready users can leave an email"; Awwwards review §6.5/§8.1 —
 * "multiple motivated conversion moments, not one; an express path that lets
 * high-intent users skip to action; a low-commitment lead capture for the 95%").
 * Chunk 5.
 *
 * PURE + node-testable on purpose. The dock itself (`conversion-express-dock.tsx`) is
 * DOM/React and can only be checked in a browser, so — exactly like chunks 3/4 pulled
 * `validate-application` / `validate-lead` out of their forms — the two decisions that
 * CAN be tested offline live here as pure functions/constants:
 *
 *   1. WHICH intent each express CTA routes to (the constants below), so the smoke can
 *      drive the real `useConversionStore` with them and prove they open the correct
 *      existing flow; and
 *   2. WHEN the dock is shown (`shouldShowExpressDock`), so the multi-moment timing
 *      rule is an exhaustively-tested contract, not a truth buried in JSX.
 *
 * It invents no CTAs and adds no flow: it only names the two intents the spec calls for
 * and the moment they are offered. Copy lives in `content/conversion` (architecture
 * §10); this module is behaviour only, so it holds no strings.
 */

/**
 * The high-intent express CTA opens the EXISTING application flow (chunk 3) — the
 * "skip-to-apply path" reachable without finishing the film. Same intent the M1
 * "Begin" pill and the Decision ask route to; this is another moment, not a new flow.
 */
export const EXPRESS_APPLY_INTENT: ConversionIntent = 'apply';

/**
 * The low-commitment express CTA opens the EXISTING lead-capture flow (chunk 4) — the
 * path for the ~95% who are not ready to apply. This is the visible trigger chunk 4
 * deliberately deferred to chunk 5 (it wired the `atlas:lead` seam ahead of its caller).
 */
export const EXPRESS_LEAD_INTENT: ConversionIntent = 'email';

/**
 * Whether the express dock should be visible + interactive at this moment.
 *
 * The multi-moment rule, chapter-aware via the EXISTING scroll read-model
 * (`useActiveChapter`) — no new scroll system:
 *
 *  - Hidden until the arrival reveal has resolved (`introComplete`), so it never
 *    competes with the goosebump moment — the same deference every other chrome
 *    overlay (wayfinding rail, goal selector, journey controls) already shows.
 *  - Present across Discipline → Transformation → Legacy: the "multiple motivated
 *    moments … convert within seconds at any point" the review demands, so a
 *    high-intent visitor never has to finish the film to act.
 *  - Retires in the Decision chapter, where the Decision's typographic ask elevates
 *    the ever-present "Begin" pill as the ONE calm, confident close (roadmap §M3 — "Ch5
 *    Decision: single confident CTA"). Stepping aside there mirrors the M2
 *    escape/express control (which also hides at `decision`) and keeps Apply reachable
 *    the whole time via that elevated pill — so nothing is trapped, nothing competes.
 *
 * `activeId === null` (before the first scroll sample) is treated as not-yet-shown.
 */
export function shouldShowExpressDock(introComplete: boolean, activeId: ChapterId | null): boolean {
  return introComplete && activeId !== null && activeId !== 'decision';
}
