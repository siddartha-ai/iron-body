'use client';

import type { CSSProperties } from 'react';
import { useAppStore } from '@/stores/app-store';
import { usePersonalization } from '@/hooks/use-personalization';
import { useActiveChapter } from '@/hooks/use-active-chapter';
import { scrollToChapter } from '@/scroll/scroll-bridge';
import { journey } from '@/content/journey';

/**
 * JourneyControls (roadmap §M2 — "agency: an escape/express affordance … never
 * trap the user"; "Returning-vs-first-time handling (skip-intro path)").
 *
 * Two small, deferential controls in the top-left — the visitor's agency over the
 * film:
 *
 *   • Skip the intro — shown only to a RETURNING visitor still in the arrival,
 *     who has seen the reveal before and shouldn't be made to sit through it
 *     again. Jumps to Discipline and latches introSkipped so it doesn't nag.
 *   • I'm ready — an express escape to the Decision (where conversion lives),
 *     present from the moment the intro completes until the visitor is already
 *     there. This is the "never trap" guarantee: conversion is always one click
 *     away, no matter how deep into the film they are.
 *
 * Both drive the single Lenis authority via the scroll bridge (no rival
 * scroller), and both go immediate under reduced motion. Discrete state only — no
 * per-frame work — so there is nothing on the render hot path here.
 */
export function JourneyControls() {
  const introComplete = useAppStore((s) => s.introComplete);
  const { activeId } = useActiveChapter();
  const { hydrated, isReturning, introSkipped, setIntroSkipped } = usePersonalization();

  const showSkip =
    hydrated && isReturning && introComplete && activeId === 'arrival' && !introSkipped;
  const showExpress = introComplete && activeId !== null && activeId !== 'decision';
  const visible = showSkip || showExpress;

  const immediate = () => useAppStore.getState().reducedMotion;

  const onSkipIntro = () => {
    setIntroSkipped(true);
    scrollToChapter('discipline', { immediate: immediate() });
  };

  const onExpress = () => {
    scrollToChapter('decision', { immediate: immediate() });
  };

  return (
    <nav
      aria-label={journey.controls.ariaLabel}
      aria-hidden={!visible}
      style={{
        position: 'fixed',
        top: '1.5rem',
        left: '1.7rem',
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '0.6rem',
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 600ms ease',
      }}
    >
      {showSkip && (
        <button type="button" onClick={onSkipIntro} style={controlStyle}>
          <span aria-hidden style={{ color: 'var(--color-gold)' }}>
            ↓
          </span>
          {journey.controls.skipIntro}
        </button>
      )}
      {showExpress && (
        <button
          type="button"
          onClick={onExpress}
          aria-label={journey.controls.expressAria}
          style={controlStyle}
        >
          <span aria-hidden style={{ color: 'var(--color-gold)' }}>
            →
          </span>
          {journey.controls.express}
        </button>
      )}
    </nav>
  );
}

/** Shared quiet-text-button styling for the controls. */
const controlStyle: CSSProperties = {
  appearance: 'none',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.55em',
  background: 'transparent',
  border: 'none',
  padding: 0,
  fontFamily: 'var(--font-sans)',
  fontSize: '0.66rem',
  letterSpacing: '0.2em',
  textTransform: 'uppercase',
  color: 'var(--color-ink-silver)',
};
