import type { ConversionIntent } from '@/stores/conversion-store';
import type { CoachingGoal } from '@/story/goals';
import type { ChapterId } from '@/story/schema';
import {
  chapterView,
  conversionClose,
  conversionOpen,
  goalSelect,
  type AnalyticsEvent,
} from '@/analytics/events';

/**
 * Analytics OBSERVATION predicates (roadmap §M4 chunk 8).
 *
 * PURE + node-testable, pulled out of `analytics-bridge` exactly as chunk 5 pulled
 * `shouldShowExpressDock` out of the dock and chunks 3/4 pulled `validate-*` out of
 * their forms: the DOM wiring can only be checked in a browser, but the DECISION —
 * "does this state transition warrant an event, and which one?" — is the part that
 * must be provably correct, so it lives here as pure functions the smoke exercises
 * exhaustively. This is where "discrete transitions only / no duplicate emission" is
 * a tested contract rather than a claim buried in an effect.
 *
 * Each predicate takes a (next, prev) pair from an EXISTING store and returns the
 * event to emit, or `null` for "nothing happened worth tracking". They have no side
 * effects — they neither read nor write anything, and never call `track` — so they
 * are safe to run in node and impossible to make fire per frame.
 */

/** The fields of the conversion store these predicates read (structural subset). */
export interface ConversionSnapshot {
  readonly open: boolean;
  readonly intent: ConversionIntent | null;
}

/** The fields of the personalization store these predicates read (structural subset). */
export interface GoalSnapshot {
  readonly goal: CoachingGoal | null;
  readonly hasChosenGoal: boolean;
}

/**
 * Funnel + drop-off. Emits `conversion_open` only on a false→true edge (a real
 * funnel entry) and `conversion_close` only on a true→false edge (a dismissal /
 * drop-off), using the PREVIOUS intent since `closeConversion` nulls it. An
 * intent-only change while the surface stays open (or any non-edge set) emits
 * nothing — so redundant store writes can never double-count.
 */
export function conversionTransitionEvent(
  next: ConversionSnapshot,
  prev: ConversionSnapshot,
): AnalyticsEvent | null {
  if (next.open && !prev.open && next.intent) {
    return conversionOpen(next.intent);
  }
  if (!next.open && prev.open && prev.intent) {
    return conversionClose(prev.intent);
  }
  return null;
}

/**
 * Goal-selection. Emits `goal_select` ONLY for a real, active choice: the goal
 * changed, it is non-null, and `hasChosenGoal` is set. `setGoal` satisfies all
 * three; `hydrateGoal` (a persisted-value replay) leaves `hasChosenGoal` false and
 * is ignored; `dismissGoalPrompt` leaves the goal unchanged and is ignored.
 */
export function goalTransitionEvent(next: GoalSnapshot, prev: GoalSnapshot): AnalyticsEvent | null {
  if (next.goal !== prev.goal && next.goal !== null && next.hasChosenGoal) {
    return goalSelect(next.goal);
  }
  return null;
}

/**
 * Scroll-depth. Emits `chapter_view` only when the active chapter actually changes
 * to a non-null chapter. Returning `null` for an unchanged value is what dedupes
 * the event when the caller (the bridge) is re-invoked with the same chapter — no
 * duplicate views, and (paired with the bridge's selector read) no per-frame work.
 */
export function chapterTransitionEvent(
  next: ChapterId | null,
  prev: ChapterId | null,
): AnalyticsEvent | null {
  if (next === null || next === prev) {
    return null;
  }
  return chapterView(next);
}
