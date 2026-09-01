'use client';

import type { CSSProperties } from 'react';
import { useAppStore } from '@/stores/app-store';
import { useConversionStore } from '@/stores/conversion-store';
import { useActiveChapter } from '@/hooks/use-active-chapter';
import { conversion } from '@/content/conversion';
import {
  shouldShowExpressDock,
  EXPRESS_APPLY_INTENT,
  EXPRESS_LEAD_INTENT,
} from '@/components/conversion/express-cta';

/**
 * ConversionExpressDock (roadmap §M4 — "Persistent + express CTA everywhere;
 * high-intent 'Apply/Book' reachable without finishing the film"; acceptance —
 * "convert within seconds at any point; high-intent users have a skip-to-apply path;
 * not-ready users can leave an email"; Awwwards review §6.5/§8.1 — "multiple motivated
 * conversion moments, not one; an express path … skip to action; a low-commitment lead
 * capture for the 95%"). M4 chunk 5.
 *
 * The review's headline flaw was ONE CTA behind a long film. Chunk 5 answers it with a
 * single quiet, persistent DOCK carrying exactly the two express moments the spec names:
 *
 *   • Apply        — the high-intent skip-to-apply path, a confident gold pill.
 *   • Not ready yet? — the low-commitment lead path for the ~95%, a whisper-quiet link.
 *
 * Both route into the EXISTING conversion architecture — `useConversionStore.
 * openConversion('apply' | 'email')` opens the SAME ConversionSurface with the SAME
 * application (chunk 3) and lead-capture (chunk 4) flows. No new modal, no new form, no
 * new scroll system. The lead control is the visible trigger chunk 4 deliberately
 * deferred to chunk 5. The intents + the show/hide policy live in the pure, node-tested
 * `express-cta` module; the copy lives in `conversion.express` (architecture §10).
 *
 * RELATIONSHIP TO THE EXISTING CTAs (nothing redesigned):
 *  - The M1 "Begin" pill (bottom-centre) is the ceremonial hero invitation and, in the
 *    Decision chapter, the ONE elevated confident CTA. Untouched. This dock is the
 *    complementary ever-present rail that turns "one CTA" into "multiple moments".
 *  - The M2 JourneyControls "I'm ready" (top-left) is a SCROLL escape to the Decision
 *    chapter; this is different — it OPENS the application directly, skipping the film.
 *
 * VISIBILITY (chapter-aware via the existing `useActiveChapter` read-model — no rival
 * scroller): shown once the arrival reveal resolves (`introComplete`) across Discipline
 * → Transformation → Legacy, and retired in the Decision chapter so it never competes
 * with the calm single close (see `shouldShowExpressDock`). It mirrors how every other
 * chrome overlay defers to the reveal, and re-renders only on the discrete
 * chapter/intro changes — nothing here touches React state per frame.
 *
 * ACCESSIBILITY: a labelled `<nav>` landmark; each control has a complete
 * `aria-label` (the visible labels are terse); when hidden it is `aria-hidden` and
 * removed from the tab order (`tabIndex=-1`) with `pointer-events:none`, so it adds
 * nothing to the page at rest. While the surface is open its `aria-modal` dialog inerts
 * this dock, and on close the surface restores focus to whichever control opened it
 * (the control stays mounted + focusable). REDUCED MOTION: the fade/lift is dropped for
 * an instant show/hide when `reducedMotion` is set.
 *
 * STYLING mirrors the repo idiom: structural styles inline; interactive pseudo-states in
 * a scoped `<style>` namespaced under `.atlas-express*` so nothing leaks and the
 * M0-locked `globals.css` is untouched.
 */

const express = conversion.express;

export function ConversionExpressDock() {
  const introComplete = useAppStore((s) => s.introComplete);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const { activeId } = useActiveChapter();

  const visible = shouldShowExpressDock(introComplete, activeId);

  // Both controls route through the single conversion store — the same entry point the
  // M1 pill and the Decision ask use — opening the EXISTING surface with the right
  // intent. No new flow, no duplicated form.
  const openApply = () => useConversionStore.getState().openConversion(EXPRESS_APPLY_INTENT);
  const openLead = () => useConversionStore.getState().openConversion(EXPRESS_LEAD_INTENT);

  const transition = reducedMotion
    ? 'none'
    : 'opacity 600ms ease, transform 600ms var(--ease-settle)';

  return (
    <>
      <style>{DOCK_CSS}</style>
      <nav
        aria-label={express.ariaLabel}
        aria-hidden={!visible}
        style={{
          position: 'fixed',
          top: '1.5rem',
          right: '1.7rem',
          zIndex: 30,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '0.7rem',
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(-8px)',
          pointerEvents: visible ? 'auto' : 'none',
          transition,
        }}
      >
        <button
          type="button"
          onClick={openApply}
          aria-label={express.apply.ariaLabel}
          tabIndex={visible ? 0 : -1}
          className="atlas-express-apply"
        >
          {express.apply.label}
          <span aria-hidden style={glyphStyle}>
            →
          </span>
        </button>
        <button
          type="button"
          onClick={openLead}
          aria-label={express.lead.ariaLabel}
          tabIndex={visible ? 0 : -1}
          className="atlas-express-lead"
        >
          {express.lead.label}
        </button>
      </nav>
    </>
  );
}

const glyphStyle: CSSProperties = { color: 'var(--color-gold)' };

// --- Scoped interactive-state styles (pseudo-selectors inline styles can't do) -
// Namespaced under `.atlas-express*`. The Apply control echoes the Begin pill's
// gold-hairline pill but a size quieter (utility, not ceremony); the lead control is a
// bare text link, so the visual weight itself encodes high-intent vs low-commitment.
// Transitions are also zeroed by the global reduced-motion media query in globals.css.
const DOCK_CSS = `
.atlas-express-apply {
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.6em;
  padding: 0.62rem 1.4rem;
  color: var(--color-ink);
  background: linear-gradient(180deg, rgba(201, 162, 75, 0.16), rgba(201, 162, 75, 0.06));
  border: 1px solid rgba(201, 162, 75, 0.5);
  border-radius: 999px;
  font-family: var(--font-sans);
  font-size: 0.72rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45);
  transition: border-color 220ms ease, box-shadow 220ms ease, background-color 220ms ease;
}
.atlas-express-apply:hover {
  background: linear-gradient(180deg, rgba(228, 192, 106, 0.24), rgba(201, 162, 75, 0.1));
  border-color: rgba(228, 192, 106, 0.7);
}
.atlas-express-apply:focus-visible {
  outline: none;
  border-color: var(--color-gold-bright);
  box-shadow: 0 0 0 3px rgba(201, 162, 75, 0.3);
}
.atlas-express-lead {
  appearance: none;
  cursor: pointer;
  background: transparent;
  border: none;
  padding: 0.15rem 0.25rem;
  font-family: var(--font-sans);
  font-size: 0.64rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--color-ink-silver);
  border-radius: 4px;
  transition: color 220ms ease, box-shadow 220ms ease;
}
.atlas-express-lead:hover {
  color: var(--color-ink);
}
.atlas-express-lead:focus-visible {
  outline: none;
  color: var(--color-ink);
  box-shadow: 0 0 0 2px rgba(201, 162, 75, 0.45);
}
`;
