'use client';

import { useEffect, useRef } from 'react';
import { usePersonalizationStore } from '@/stores/personalization-store';
import {
  beginSession,
  readPersonalization,
  writePersonalization,
} from '@/lib/personalization-storage';

/**
 * PersonalizationController (roadmap §M2 — "Returning-vs-first-time handling
 * (skip-intro path)"; goal "stored in state").
 *
 * A non-visual client component: the bridge between the persistent localStorage
 * record and the synchronous personalization store. It does the one thing the
 * store deliberately does NOT (touch the browser), so the store stays a pure,
 * SSR-safe container.
 *
 * On mount (client only) it hydrates once: reads the stored record, decides
 * first-time-vs-returning, replays a previously-chosen goal, and records the
 * visit. Thereafter it persists the goal whenever the visitor changes it. All
 * storage access is guarded upstream, so privacy mode / SSR degrade silently to
 * "first-time visitor, no stored goal".
 */
export function PersonalizationController() {
  const setReturning = usePersonalizationStore((s) => s.setReturning);
  const setHydrated = usePersonalizationStore((s) => s.setHydrated);
  const hydrateGoal = usePersonalizationStore((s) => s.hydrateGoal);

  // The visitor's first-recorded-visit timestamp, captured at hydration and
  // reused on every later persist so "first seen" never drifts forward.
  const firstSeenAtRef = useRef<number | null>(null);
  // Run the hydration body exactly once per real mount — guards against React
  // StrictMode's dev-only setup→cleanup→setup double-invoke, which would
  // otherwise call the non-idempotent beginSession() twice and mis-read a fresh
  // session as a same-session refresh. A genuine remount gets a new fiber (fresh
  // ref) and correctly re-hydrates.
  const hydratedOnceRef = useRef(false);

  useEffect(() => {
    if (hydratedOnceRef.current) return;
    hydratedOnceRef.current = true;

    const rec = readPersonalization();
    const freshSession = beginSession();
    const firstSeenAt = rec?.firstSeenAt ?? Date.now();
    firstSeenAtRef.current = firstSeenAt;

    // Returning ⇒ has ever visited before AND this is a genuinely new session
    // (not an in-session refresh) — so we never offer to skip an intro the
    // visitor is still watching.
    setReturning(rec !== null && freshSession);

    // Replay a previously-chosen goal WITHOUT flipping the "actively chose"
    // latch: a returning visitor sees their graded film, but the goal prompt
    // logic can still tell hydration from a fresh in-session choice.
    if (rec?.goal) hydrateGoal(rec.goal);

    // Record the visit: stamps firstSeenAt for a true first-timer; preserves it
    // (and any stored goal) otherwise.
    writePersonalization({ goal: rec?.goal ?? null, firstSeenAt });
    setHydrated(true);
  }, [setReturning, setHydrated, hydrateGoal]);

  // Persist the goal on every change after hydration. Subscribing to the store
  // directly (not via a selector + render) keeps persistence off the render path
  // and fires exactly on goal transitions. Registered after the hydration effect,
  // so it intentionally does not re-persist the hydration replay above.
  useEffect(() => {
    const unsubscribe = usePersonalizationStore.subscribe((state, prev) => {
      if (state.goal === prev.goal) return;
      const firstSeenAt = firstSeenAtRef.current ?? Date.now();
      writePersonalization({ goal: state.goal, firstSeenAt });
    });
    return unsubscribe;
  }, []);

  return null;
}
