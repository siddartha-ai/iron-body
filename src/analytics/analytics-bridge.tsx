'use client';

import { useEffect, useRef } from 'react';
import { useConversionStore } from '@/stores/conversion-store';
import { usePersonalizationStore } from '@/stores/personalization-store';
import { useScrollStore } from '@/stores/scroll-store';
import { track } from '@/analytics/analytics';
import { ctaClick } from '@/analytics/events';
import {
  chapterTransitionEvent,
  conversionTransitionEvent,
  goalTransitionEvent,
} from '@/analytics/observe';
import type { ChapterId } from '@/story/schema';

/**
 * AnalyticsBridge (roadmap §M4 chunk 8 — analytics + conversion tracking).
 *
 * The non-visual runtime observer that turns EXISTING app signals into analytics
 * events. It renders nothing and mounts beside the other non-visual runtime
 * controllers (DomControllers). Its defining rule: it OBSERVES; it never creates
 * business logic. Every CTA, funnel state change, goal choice, and chapter entry is
 * ALREADY produced by locked M1–M4 code — this bridge only listens at the right
 * boundary and forwards the pure `observe` predicates' decision to the `track` seam
 * (which itself no-ops unless a provider is configured AND consent is granted).
 *
 * Two boundaries, each chosen for its store's write cadence:
 *
 *  - CONVERSION + GOAL use vanilla `store.subscribe((state, prev) => …)`, exactly
 *    the precedent PersonalizationController set. These stores change ONLY on
 *    discrete user actions (opening/closing the surface, choosing a goal) — never
 *    per frame — so a diffing subscription is correct. The `observe` predicates
 *    decide whether the transition emits, so redundant sets never double-count.
 *    StrictMode's setup→cleanup→setup is safe: the effect returns the unsubscribe,
 *    leaving exactly one live subscription.
 *
 *  - SCROLL-DEPTH uses a zustand SELECTOR (`useScrollStore(s => s.activeChapter)`),
 *    NOT a raw subscribe. This is the load-bearing "no per-frame analytics"
 *    decision: the scroll store is written EVERY FRAME by the Director
 *    (setProgress / setChapterContext), so a raw `.subscribe` callback would run
 *    ~60×/s. A selector re-renders only when the discrete `activeChapter` actually
 *    changes — the same discrete read-model `useActiveChapter` relies on — so the
 *    effect runs only on a real chapter change. A ref carries the previous chapter
 *    so the pure predicate can dedupe (StrictMode double-invoke included).
 *
 * PRIVACY: it forwards only closed enums (intent / goal / chapter / cta id). It
 * never reads a form field, an email, a name, a pointer/gyro coordinate, or the
 * per-frame scroll progress — those signals are not observed at all.
 */
export function AnalyticsBridge(): null {
  // --- Scroll-depth: discrete chapter changes only (selector, never per-frame).
  const activeChapter = useScrollStore((s) => s.activeChapter);
  const lastChapterRef = useRef<ChapterId | null>(null);

  useEffect(() => {
    const event = chapterTransitionEvent(activeChapter, lastChapterRef.current);
    if (event) {
      lastChapterRef.current = activeChapter;
      track(event);
    }
  }, [activeChapter]);

  // --- Conversion funnel + drop-off, goal-selection, and CTA interactions. -----
  // All wired once on mount and torn down on unmount. Each observes an EXISTING
  // signal at its natural boundary; none introduces new business logic.
  useEffect(() => {
    // Funnel (open false→true) and drop-off (open true→false). The store routes
    // EVERY entry point through here — the M1 Begin pill, the express dock, and
    // the info trigger all call openConversion — so this one boundary captures the
    // whole funnel. The pure predicate picks the event (and returns null on
    // non-edges), so nothing is double-counted.
    const unsubscribeConversion = useConversionStore.subscribe((state, prev) => {
      const event = conversionTransitionEvent(state, prev);
      if (event) {
        track(event);
      }
    });

    // Goal-selection: a real, active choice only (the predicate excludes hydration
    // replays and prompt dismissals).
    const unsubscribeGoal = usePersonalizationStore.subscribe((state, prev) => {
      const event = goalTransitionEvent(state, prev);
      if (event) {
        track(event);
      }
    });

    // CTA interactions: the app's two existing, first-class CTA window events. No
    // new event is invented; the express dock / info trigger clicks are captured
    // via the funnel-open boundary above rather than a duplicate CTA event.
    const onBegin = () => track(ctaClick('begin'));
    const onLead = () => track(ctaClick('lead'));
    window.addEventListener('atlas:begin', onBegin);
    window.addEventListener('atlas:lead', onLead);

    return () => {
      unsubscribeConversion();
      unsubscribeGoal();
      window.removeEventListener('atlas:begin', onBegin);
      window.removeEventListener('atlas:lead', onLead);
    };
  }, []);

  return null;
}
