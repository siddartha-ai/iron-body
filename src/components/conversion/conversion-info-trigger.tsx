'use client';

import type { CSSProperties } from 'react';
import { useAppStore } from '@/stores/app-store';
import { useConversionStore } from '@/stores/conversion-store';
import { useActiveChapter } from '@/hooks/use-active-chapter';
import { conversion } from '@/content/conversion';
import { shouldShowInfoTrigger, INFO_INTENT } from '@/components/conversion/info-cta';

/**
 * ConversionInfoTrigger (roadmap §M4 — "Rational-brain content … accessible without
 * the full journey"; acceptance — "program/pricing/process are findable"; Awwwards
 * review §3.3 "a ready-to-buy visitor literally cannot find out what they'd be buying",
 * §4.2 "how does anyone find programs … without scrubbing the whole film", §6.5
 * "accessible, honest program/process/pricing info"). M4 chunk 6.
 *
 * The persistent, findable entry point to the rational-brain surface. It opens the
 * EXISTING ConversionSurface with the 'info' intent (`openConversion('info')`) — the
 * same store, the same surface the Begin pill, express dock, apply, and lead paths all
 * route through. No new modal, no new form, no new scroll system; the body it reveals
 * is `ConversionInfoPanel`, which renders the existing process / programs / investment.
 *
 * WHY A SEPARATE CONTROL (not added to the chunk-5 express dock): the express dock is
 * LOCKED at exactly the two CTAs the spec names (Apply + "Not ready yet?") and must not
 * grow a third. This is a distinct, lower-key affordance for a distinct job — pulling
 * the facts, not converting — so it is its own isolated control in the one free corner
 * (bottom-right; the arrival scroll-cue that lives there has receded by the time this
 * shows). Conversion affordances sit on the right edge (dock top-right, this bottom-
 * right); orientation/agency sit on the left (rail, goal selector, journey controls).
 *
 * VISIBILITY mirrors the express dock via the pure, node-tested `info-cta` policy and
 * the EXISTING `useActiveChapter` read-model (no rival scroller): hidden through the
 * arrival reveal, present Discipline → Transformation → Legacy (the rational brain
 * wants facts BEFORE it decides), and retired in the Decision chapter so it never
 * competes with the single confident close. It re-renders only on the discrete
 * chapter/intro changes — nothing here touches React state per frame.
 *
 * ACCESSIBILITY: a single labelled `<button>` (the visible label is terse, so the
 * complete ask is in `aria-label`, from content). When hidden it is `aria-hidden`,
 * removed from the tab order (`tabIndex=-1`), and `pointer-events:none`, so it adds
 * nothing to the page at rest; while the surface is open its `aria-modal` dialog inerts
 * this control, and on close the surface restores focus to it (it stays mounted +
 * focusable). REDUCED MOTION: the fade/lift is dropped for an instant show/hide.
 *
 * STYLING mirrors the repo idiom: structural styles inline; interactive pseudo-states
 * in a scoped `<style>` namespaced under `.atlas-info-trigger` so nothing leaks and the
 * M0-locked `globals.css` is untouched. A quiet gold-hairline chip — findable, but a
 * clear step below the gold Apply pill so it never competes with the high-intent path.
 */

const trigger = conversion.info.trigger;

export function ConversionInfoTrigger() {
  const introComplete = useAppStore((s) => s.introComplete);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const { activeId } = useActiveChapter();

  const visible = shouldShowInfoTrigger(introComplete, activeId);

  // Routes through the single conversion store — the same entry point every other
  // conversion affordance uses — opening the EXISTING surface with the 'info' intent.
  const open = () => useConversionStore.getState().openConversion(INFO_INTENT);

  const transition = reducedMotion
    ? 'none'
    : 'opacity 600ms ease, transform 600ms var(--ease-settle)';

  return (
    <>
      <style>{TRIGGER_CSS}</style>
      <button
        type="button"
        onClick={open}
        aria-label={trigger.ariaLabel}
        aria-hidden={!visible}
        tabIndex={visible ? 0 : -1}
        className="atlas-info-trigger"
        style={{
          position: 'fixed',
          bottom: '1.7rem',
          right: '1.7rem',
          zIndex: 30,
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(8px)',
          pointerEvents: visible ? 'auto' : 'none',
          transition,
        }}
      >
        <span aria-hidden style={markerStyle} />
        {trigger.label}
      </button>
    </>
  );
}

const markerStyle: CSSProperties = {
  width: '2px',
  height: '0.85em',
  borderRadius: '2px',
  background: 'var(--color-gold)',
};

// --- Scoped interactive-state styles (pseudo-selectors inline styles can't do) -
// Namespaced under `.atlas-info-trigger`. A quiet gold-hairline chip: silver caps that
// warm to ink on hover, a gold-bright focus ring. Deliberately lighter than the
// express Apply pill so the high-intent path stays the visual lead. Transitions are
// also zeroed by the global reduced-motion media query in globals.css.
const TRIGGER_CSS = `
.atlas-info-trigger {
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.55em;
  padding: 0.5rem 1.1rem;
  color: var(--color-ink-silver);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.03), rgba(255, 255, 255, 0));
  border: 1px solid rgba(138, 141, 146, 0.3);
  border-radius: 999px;
  font-family: var(--font-sans);
  font-size: 0.64rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  transition: color 220ms ease, border-color 220ms ease, box-shadow 220ms ease,
    background-color 220ms ease;
}
.atlas-info-trigger:hover {
  color: var(--color-ink);
  border-color: rgba(201, 162, 75, 0.5);
}
.atlas-info-trigger:focus-visible {
  outline: none;
  color: var(--color-ink);
  border-color: var(--color-gold-bright);
  box-shadow: 0 0 0 3px rgba(201, 162, 75, 0.3);
}
`;
