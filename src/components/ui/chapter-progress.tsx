'use client';

import { useEffect, useRef } from 'react';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { scrollToChapter } from '@/scroll/scroll-bridge';
import { useActiveChapter } from '@/hooks/use-active-chapter';
import { journey } from '@/content/journey';
import type { ChapterId } from '@/story/schema';

/**
 * ChapterProgress (roadmap §M2 — "Wayfinding: a non-intrusive progress cue +
 * chapter access"; acceptance — "the visitor can always tell where they are").
 *
 * A thin vertical rail on the left edge: a muted track, a gold fill that tracks
 * the damped playhead, and five ticks at each chapter's true global start. It
 * answers both wayfinding questions at once — WHERE am I (fill height + the
 * highlighted tick + the current chapter's name) and HOW do I move (each tick is
 * a button that glides the film to that chapter through the single Lenis
 * authority, never a second scroller).
 *
 * Performance: the continuous fill is written to a ref by an rAF loop reading the
 * store (off the React render path, exactly like ScrollCue/HeroType); only the
 * discrete active-chapter change re-renders (via useActiveChapter). Ticks derive
 * their positions from the composed ranges, so the rail can never drift from the
 * real timeline. It stays out of the way during the arrival reveal (fades in on
 * introComplete) and remains fully usable under reduced motion — wayfinding is an
 * access aid, not a flourish; jumps just become immediate.
 */
export function ChapterProgress() {
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const introComplete = useAppStore((s) => s.introComplete);
  const { sequence, activeId } = useActiveChapter();

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const el = fillRef.current;
      if (el) {
        const progress = useScrollStore.getState().progress;
        el.style.height = `${(progress * 100).toFixed(2)}%`;
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onJump = (id: ChapterId) => {
    // Reduced motion → immediate; otherwise a deliberate glide through Lenis.
    scrollToChapter(id, { immediate: useAppStore.getState().reducedMotion });
  };

  const activeLabel = sequence.find((c) => c.id === activeId)?.label ?? '';

  return (
    <nav
      aria-label={journey.wayfinding.ariaLabel}
      // Keyboard/SR guard (M6 Ch5): the rail is invisible + pointer-inert during the
      // arrival reveal (opacity 0, pointer-events:none until introComplete), so it
      // also leaves the a11y tree until then; the ticks below drop out of the tab
      // order in step, so Tab can't reach an off-screen jump control (nor can the new
      // focus ring frame one). Once the intro completes it is fully usable. Mirrors
      // the express dock / journey controls idiom — no behavior change once shown.
      aria-hidden={!introComplete}
      style={{
        position: 'fixed',
        left: '1.7rem',
        top: '50%',
        transform: 'translateY(-50%)',
        zIndex: 22,
        display: 'flex',
        alignItems: 'center',
        gap: '0.85rem',
        opacity: introComplete ? 1 : 0,
        pointerEvents: introComplete ? 'auto' : 'none',
        transition: 'opacity 700ms ease',
      }}
    >
      {/* The rail: track + playhead fill + chapter ticks. */}
      <div style={{ position: 'relative', width: '14px', height: 'min(44vh, 360px)' }}>
        <span
          aria-hidden
          style={{
            position: 'absolute',
            left: '6px',
            top: 0,
            bottom: 0,
            width: '1px',
            background: 'rgba(138,141,146,0.28)',
          }}
        />
        <span
          ref={fillRef}
          aria-hidden
          style={{
            position: 'absolute',
            left: '6px',
            top: 0,
            width: '1px',
            height: '0%',
            background: 'linear-gradient(180deg, rgba(201,162,75,0.35), var(--color-gold))',
          }}
        />
        {sequence.map((c) => {
          const isActive = c.id === activeId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onJump(c.id)}
              aria-label={`${journey.wayfinding.jumpPrefix} ${c.label}`}
              aria-current={isActive ? 'true' : undefined}
              tabIndex={introComplete ? 0 : -1}
              style={{
                position: 'absolute',
                left: 0,
                top: `${(c.range[0] * 100).toFixed(2)}%`,
                transform: 'translateY(-50%)',
                width: '14px',
                height: '14px',
                display: 'grid',
                placeItems: 'center',
                padding: 0,
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <span
                aria-hidden
                style={{
                  display: 'block',
                  width: isActive ? '8px' : '5px',
                  height: isActive ? '8px' : '5px',
                  borderRadius: '999px',
                  background: isActive ? 'var(--color-gold-bright)' : 'var(--color-ink-muted)',
                  boxShadow: isActive ? '0 0 10px rgba(201,162,75,0.65)' : 'none',
                  transition: 'width 300ms ease, height 300ms ease, background-color 300ms ease',
                }}
              />
            </button>
          );
        })}
      </div>

      {/* Current chapter name — vertical, echoing the scroll cue's motif. */}
      <span
        aria-live="polite"
        style={{
          writingMode: 'vertical-rl',
          fontFamily: 'var(--font-sans)',
          fontSize: '0.6rem',
          letterSpacing: '0.34em',
          textTransform: 'uppercase',
          color: 'var(--color-ink-silver)',
          userSelect: 'none',
        }}
      >
        {activeLabel}
      </span>
    </nav>
  );
}
