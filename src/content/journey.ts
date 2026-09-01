import type { CoachingGoal } from '@/story/goals';

/**
 * Journey copy (architecture §10 — "Copy lives in content, not JSX"; roadmap
 * §M2 — wayfinding + agency + personalization).
 *
 * The strings for the M2 chrome: the goal selector, the wayfinding rail, and the
 * agency controls (skip-intro / express-to-decision). Chapter DISPLAY labels are
 * NOT here — they come from CHAPTER_SEQUENCE (story/compose), the single source
 * of truth for the timeline, so the rail can never drift from the actual
 * chapters. Placeholder voice, consistent with content/copy.ts, until the coach's
 * real words are sourced.
 */

/** Selector option copy for one coaching goal. */
export interface GoalOptionCopy {
  readonly id: CoachingGoal;
  /** Short label on the chip. */
  readonly label: string;
  /** One-line intent beneath the label. */
  readonly blurb: string;
}

export const journey = {
  /** Early goal selection (personalization framework). */
  goal: {
    /** Prompt shown once the arrival has resolved. */
    prompt: 'What are you here to build?',
    /** Reassurance that this is low-stakes and reversible. */
    hint: 'The film adapts to you. Change it anytime.',
    /** Dismiss-without-choosing affordance (keeps the neutral spine). */
    dismiss: 'Not sure yet',
    /** Accessible label for the selector region. */
    ariaLabel: 'Choose what you are training for',
    /** The four goals, in canonical order. */
    options: [
      { id: 'fat-loss', label: 'Lean out', blurb: 'Strip fat, keep the muscle.' },
      { id: 'muscle', label: 'Build muscle', blurb: 'Add real, lasting size.' },
      { id: 'recomp', label: 'Recomposition', blurb: 'Leaner and stronger at once.' },
      { id: 'prep', label: 'Stage prep', blurb: 'Contest-ready, peaked to the day.' },
    ] as readonly GoalOptionCopy[],
  },

  /** Wayfinding rail (progress cue + chapter access). */
  wayfinding: {
    /** Accessible label for the chapter navigation landmark. */
    ariaLabel: 'Chapters',
    /** Prefix for each chapter tick's accessible name (e.g. "Go to Discipline"). */
    jumpPrefix: 'Go to',
  },

  /** Agency controls (never trap the user). */
  controls: {
    /** Returning-visitor escape from the intro reveal. */
    skipIntro: 'Skip the intro',
    /** Express path straight to the decision/conversion, always available. */
    express: "I'm ready",
    /** Accessible description of the express control. */
    expressAria: 'Skip ahead to the decision',
    /** Accessible label for the controls cluster. */
    ariaLabel: 'Journey controls',
  },
} as const;

export type Journey = typeof journey;
