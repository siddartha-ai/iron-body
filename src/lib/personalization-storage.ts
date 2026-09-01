import { COACHING_GOALS, type CoachingGoal } from '@/story/goals';

/**
 * Personalization persistence (roadmap §M2 — goal "stored in state";
 * "Returning-vs-first-time handling").
 *
 * Small, guarded localStorage helpers so the returning-visitor path and the
 * chosen goal survive across visits. All access is wrapped: SSR (no `window`)
 * and privacy-mode (localStorage throws) both degrade to "first-time visitor,
 * no stored goal" rather than crashing. Kept out of the store so the store stays
 * a pure synchronous container and this is independently testable.
 */

const STORAGE_KEY = 'atlas.personalization.v1';
const SESSION_KEY = 'atlas.session.v1';

export interface StoredPersonalization {
  /** Previously-selected goal, if any. */
  readonly goal: CoachingGoal | null;
  /** Epoch ms of the visitor's first recorded visit (returning-visitor signal). */
  readonly firstSeenAt: number;
}

function isCoachingGoal(value: unknown): value is CoachingGoal {
  return typeof value === 'string' && (COACHING_GOALS as readonly string[]).includes(value);
}

/** Read the stored record, or null if none/unavailable/corrupt. */
export function readPersonalization(): StoredPersonalization | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const goal = isCoachingGoal(parsed.goal) ? parsed.goal : null;
    const firstSeenAt =
      typeof parsed.firstSeenAt === 'number' && Number.isFinite(parsed.firstSeenAt)
        ? parsed.firstSeenAt
        : Date.now();
    return { goal, firstSeenAt };
  } catch {
    return null;
  }
}

/** Write the record (best-effort; silently ignores storage failures). */
export function writePersonalization(record: StoredPersonalization): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    /* storage unavailable (privacy mode / quota) — personalization is best-effort */
  }
}

/**
 * Mark this browser session active and report whether it was already running.
 *
 * "Returning visitor" (skip-intro path) should mean a genuine LATER visit — not
 * an in-session page refresh, which would jarringly offer to skip an intro the
 * visitor is still watching. We split the two signals: `firstSeenAt` in
 * localStorage answers "have they EVER been here" (survives close), while a
 * sessionStorage flag answers "is this the SAME tab session" (cleared on close).
 * A returning visitor is therefore `hasEverVisited && !isSameSession`.
 *
 * Returns true if this is a fresh session (the flag was not already set), false
 * on a same-session refresh. Storage-unavailable degrades to `true` (fresh),
 * which combined with a null localStorage read collapses to first-time — the
 * safe default.
 */
export function beginSession(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const active = window.sessionStorage.getItem(SESSION_KEY) === '1';
    if (!active) window.sessionStorage.setItem(SESSION_KEY, '1');
    return !active;
  } catch {
    return true;
  }
}
