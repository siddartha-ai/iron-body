import { create } from 'zustand';
import type { CoachingGoal } from '@/story/goals';

/**
 * usePersonalizationStore (roadmap §M2 — "Personalization framework: early goal
 * selection … stored in state"; "Returning-vs-first-time handling (skip-intro
 * path)").
 *
 * A small, focused store (architecture §2 — "small, focused stores, not one
 * god-store") for who the visitor is and what they came for. Deliberately SEPARATE
 * from the M0 app-store so that (a) the locked app-store is untouched and (b)
 * personalization has one clear home.
 *
 * State is authored with neutral first-time defaults so it is SSR-safe: the
 * server and the first client render agree (goal null, first-time), and the
 * PersonalizationController hydrates the real values from localStorage in a
 * post-mount effect — no hydration mismatch. Persistence itself lives in the
 * controller (this store stays a pure, synchronous state container).
 */
export interface PersonalizationState {
  /** The visitor's selected coaching goal, or null until chosen. */
  goal: CoachingGoal | null;
  /** True once the visitor has actively chosen (or explicitly skipped) a goal. */
  hasChosenGoal: boolean;
  /** True if a prior visit was detected (drives the skip-intro path). */
  isReturning: boolean;
  /** True once localStorage has been read (so UI doesn't flash pre-hydration). */
  hydrated: boolean;
  /** True once the visitor has skipped past the intro (Arrival) this session. */
  introSkipped: boolean;

  /** Choose a goal (marks hasChosenGoal). */
  setGoal: (goal: CoachingGoal) => void;
  /** Dismiss the goal prompt without choosing (marks hasChosenGoal, goal stays). */
  dismissGoalPrompt: () => void;
  /** Set returning-visitor state (from the controller's localStorage read). */
  setReturning: (isReturning: boolean) => void;
  /** Mark hydration complete (from the controller). */
  setHydrated: (hydrated: boolean) => void;
  /** Hydrate a previously-stored goal without flipping the "actively chose" latch. */
  hydrateGoal: (goal: CoachingGoal | null) => void;
  /** Mark the intro as skipped this session. */
  setIntroSkipped: (skipped: boolean) => void;
}

export const usePersonalizationStore = create<PersonalizationState>((set) => ({
  goal: null,
  hasChosenGoal: false,
  isReturning: false,
  hydrated: false,
  introSkipped: false,

  setGoal: (goal) => set({ goal, hasChosenGoal: true }),
  dismissGoalPrompt: () => set({ hasChosenGoal: true }),
  setReturning: (isReturning) => set({ isReturning }),
  setHydrated: (hydrated) => set({ hydrated }),
  hydrateGoal: (goal) => set({ goal }),
  setIntroSkipped: (introSkipped) => set({ introSkipped }),
}));
