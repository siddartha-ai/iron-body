'use client';

import { useAppStore } from '@/stores/app-store';
import { usePersonalization } from '@/hooks/use-personalization';
import { journey } from '@/content/journey';
import type { CoachingGoal } from '@/story/goals';

/**
 * GoalSelector (roadmap §M2 — "Personalization framework: early goal selection …
 * so the journey reshapes"; acceptance — "choosing a goal demonstrably alters the
 * journey").
 *
 * A quiet, dismissible prompt in the lower-left that appears AFTER the arrival has
 * resolved (so it never competes with the reveal) and only for a visitor who has
 * neither chosen nor dismissed. Picking a goal writes to the personalization
 * store; the StoryboardBinder re-grades the film in-canvas on the next frame, so
 * the choice is felt immediately without a reload or a seam. "Not sure yet"
 * dismisses to the neutral shared spine — a goal is an invitation, never a gate.
 *
 * SSR-safe: server + first client render use neutral store defaults (not
 * hydrated) → hidden, so there is no hydration flash and no mismatch. A returning
 * visitor whose goal was replayed from storage (goal set, not "chosen") is not
 * re-prompted, since visibility requires goal === null.
 */
export function GoalSelector() {
  const introComplete = useAppStore((s) => s.introComplete);
  const { goal, hasChosenGoal, hydrated, setGoal, dismissGoalPrompt } = usePersonalization();

  const visible = hydrated && introComplete && goal === null && !hasChosenGoal;

  const choose = (id: CoachingGoal) => setGoal(id);

  return (
    <section
      aria-label={journey.goal.ariaLabel}
      aria-hidden={!visible}
      style={{
        position: 'fixed',
        left: '2rem',
        bottom: '2rem',
        zIndex: 26,
        maxWidth: '17rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.9rem',
        padding: '1.25rem 1.35rem',
        background: 'linear-gradient(180deg, rgba(10,10,11,0.82), rgba(5,5,5,0.9))',
        border: '1px solid rgba(201,162,75,0.28)',
        borderRadius: '14px',
        backdropFilter: 'blur(10px)',
        boxShadow: '0 12px 48px rgba(0,0,0,0.55)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(12px)',
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 600ms ease, transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.02rem',
            lineHeight: 1.2,
            color: 'var(--color-ink)',
          }}
        >
          {journey.goal.prompt}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-sans)',
            fontSize: '0.68rem',
            letterSpacing: '0.02em',
            color: 'var(--color-ink-muted)',
          }}
        >
          {journey.goal.hint}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {journey.goal.options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => choose(opt.id)}
            tabIndex={visible ? 0 : -1}
            style={{
              appearance: 'none',
              cursor: 'pointer',
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.1rem',
              padding: '0.6rem 0.75rem',
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(138,141,146,0.22)',
              borderRadius: '9px',
              color: 'var(--color-ink)',
              transition: 'border-color 260ms ease, background-color 260ms ease',
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: '0.82rem',
                letterSpacing: '0.02em',
              }}
            >
              {opt.label}
            </span>
            <span
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: '0.66rem',
                color: 'var(--color-ink-muted)',
              }}
            >
              {opt.blurb}
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={dismissGoalPrompt}
        tabIndex={visible ? 0 : -1}
        style={{
          appearance: 'none',
          cursor: 'pointer',
          alignSelf: 'flex-start',
          background: 'transparent',
          border: 'none',
          padding: 0,
          fontFamily: 'var(--font-sans)',
          fontSize: '0.64rem',
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: 'var(--color-ink-muted)',
        }}
      >
        {journey.goal.dismiss}
      </button>
    </section>
  );
}
