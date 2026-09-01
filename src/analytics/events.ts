import type { ConversionIntent } from '@/stores/conversion-store';
import type { CoachingGoal } from '@/story/goals';
import type { ChapterId } from '@/story/schema';

/**
 * Analytics event vocabulary (roadmap §M4 — "Conversion System", chunk 8:
 * "Analytics + conversion tracking: funnel events, drop-off, goal-selection,
 * scroll-depth, CTA interactions; consent-compliant").
 *
 * PURE + node-testable on purpose — exactly like chunks 3/4/5 pulled
 * `validate-application` / `validate-lead` / `express-cta` out of their DOM so the
 * offline smoke can prove the contract. This module holds the ONLY thing about
 * analytics that can be verified without a browser: the exact set of events, their
 * exact names, and their exact payload SHAPES. It has no side effects, imports no
 * DOM/React/CSS, and only imports TYPES (erased at build) — so the smoke can
 * execute it directly in node and assert names, shapes, and the ABSENCE of PII.
 *
 * The five events map 1:1 onto the five spec categories, and each is built ONLY
 * from an EXISTING signal the app already produces (see `analytics-bridge`):
 *
 *   spec category      event name          existing signal it observes
 *   ─────────────────  ──────────────────  ──────────────────────────────────────
 *   CTA interactions   cta_click           window `atlas:begin` / `atlas:lead`
 *   funnel events      conversion_open     useConversionStore open false→true
 *   drop-off           conversion_close    useConversionStore open true→false
 *   goal-selection     goal_select         usePersonalizationStore goal transition
 *   scroll-depth       chapter_view        useScrollStore.activeChapter change
 *
 * Every payload is a closed enum / literal (an intent, a goal, a chapter id, or a
 * CTA id). By construction there is NOWHERE to put an email, a name, a form value,
 * a coordinate, or any free text — the PII-exclusion is a TYPE guarantee, not a
 * convention. No event carries the visitor's application/lead-capture input.
 */

/**
 * Which CTA affordance was clicked. `begin` = the M1 "Begin" pill (dispatches the
 * existing `atlas:begin` seam); `lead` = the low-commitment lead-capture affordance
 * (the existing `atlas:lead` seam). These are the app's two first-class, already-
 * dispatched CTA-interaction events — no new CTA event is invented here.
 */
export type CtaId = 'begin' | 'lead';

/** The exact, frozen event-name strings. The single source of truth for names. */
export const ANALYTICS_EVENT_NAMES = {
  CTA_CLICK: 'cta_click',
  CONVERSION_OPEN: 'conversion_open',
  CONVERSION_CLOSE: 'conversion_close',
  GOAL_SELECT: 'goal_select',
  CHAPTER_VIEW: 'chapter_view',
} as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[keyof typeof ANALYTICS_EVENT_NAMES];

/**
 * The discriminated union of every analytics event. Adding a property that is not
 * one of these closed enums (e.g. an email) is a compile error — this is the
 * PII-exclusion guarantee at the type level.
 */
export type AnalyticsEvent =
  | { readonly name: typeof ANALYTICS_EVENT_NAMES.CTA_CLICK; readonly cta: CtaId }
  | {
      readonly name: typeof ANALYTICS_EVENT_NAMES.CONVERSION_OPEN;
      readonly intent: ConversionIntent;
    }
  | {
      readonly name: typeof ANALYTICS_EVENT_NAMES.CONVERSION_CLOSE;
      readonly intent: ConversionIntent;
    }
  | { readonly name: typeof ANALYTICS_EVENT_NAMES.GOAL_SELECT; readonly goal: CoachingGoal }
  | { readonly name: typeof ANALYTICS_EVENT_NAMES.CHAPTER_VIEW; readonly chapter: ChapterId };

/** CTA interaction — a first-class CTA affordance was clicked. */
export function ctaClick(cta: CtaId): AnalyticsEvent {
  return { name: ANALYTICS_EVENT_NAMES.CTA_CLICK, cta };
}

/** Funnel event — the conversion surface opened with a given intent. */
export function conversionOpen(intent: ConversionIntent): AnalyticsEvent {
  return { name: ANALYTICS_EVENT_NAMES.CONVERSION_OPEN, intent };
}

/** Drop-off — the conversion surface was dismissed (closed) for a given intent. */
export function conversionClose(intent: ConversionIntent): AnalyticsEvent {
  return { name: ANALYTICS_EVENT_NAMES.CONVERSION_CLOSE, intent };
}

/** Goal-selection — the visitor actively chose a coaching goal. */
export function goalSelect(goal: CoachingGoal): AnalyticsEvent {
  return { name: ANALYTICS_EVENT_NAMES.GOAL_SELECT, goal };
}

/** Scroll-depth — the visitor entered a new chapter of the film. */
export function chapterView(chapter: ChapterId): AnalyticsEvent {
  return { name: ANALYTICS_EVENT_NAMES.CHAPTER_VIEW, chapter };
}
