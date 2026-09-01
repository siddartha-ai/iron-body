'use client';

import { usePersonalizationStore } from '@/stores/personalization-store';
import type { CoachingGoal } from '@/story/goals';

/**
 * usePersonalization (roadmap §M2 — personalization framework; architecture §11).
 *
 * The React-facing read/write model over the personalization store for the DOM
 * chrome (goal selector, journey controls). Each field is selected individually
 * so a consumer re-renders only when the slice it uses changes, and the action
 * references are stable (zustand). The PersonalizationController owns hydration
 * and persistence; this hook is purely the UI's handle on the state.
 */
export interface PersonalizationApi {
  /** The chosen (or hydrated) coaching goal, or null. */
  readonly goal: CoachingGoal | null;
  /** True once the visitor has actively chosen OR dismissed the goal prompt. */
  readonly hasChosenGoal: boolean;
  /** True if a prior-session visit was detected (skip-intro path). */
  readonly isReturning: boolean;
  /** True once localStorage has been read (gate UI so it never flashes). */
  readonly hydrated: boolean;
  /** True once the visitor has skipped the intro this session. */
  readonly introSkipped: boolean;
  /** Choose a goal (re-grades the film; marks hasChosenGoal). */
  readonly setGoal: (goal: CoachingGoal) => void;
  /** Dismiss the prompt without choosing (keeps the neutral spine). */
  readonly dismissGoalPrompt: () => void;
  /** Mark the intro skipped this session. */
  readonly setIntroSkipped: (skipped: boolean) => void;
}

export function usePersonalization(): PersonalizationApi {
  const goal = usePersonalizationStore((s) => s.goal);
  const hasChosenGoal = usePersonalizationStore((s) => s.hasChosenGoal);
  const isReturning = usePersonalizationStore((s) => s.isReturning);
  const hydrated = usePersonalizationStore((s) => s.hydrated);
  const introSkipped = usePersonalizationStore((s) => s.introSkipped);
  const setGoal = usePersonalizationStore((s) => s.setGoal);
  const dismissGoalPrompt = usePersonalizationStore((s) => s.dismissGoalPrompt);
  const setIntroSkipped = usePersonalizationStore((s) => s.setIntroSkipped);

  return {
    goal,
    hasChosenGoal,
    isReturning,
    hydrated,
    introSkipped,
    setGoal,
    dismissGoalPrompt,
    setIntroSkipped,
  };
}
