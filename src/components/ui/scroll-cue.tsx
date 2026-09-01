'use client';

import { useEffect, useRef } from 'react';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { presenceWindow } from '@/lib/reveal';
import { copy } from '@/content/copy';

/**
 * ScrollCue (hero storyboard — Scene 7 "the viewer begins scrolling"; §5).
 *
 * The quiet wayfinding that invites the first scroll once the subject has
 * arrived. It appears late in the reveal, then recedes as soon as the visitor
 * actually starts moving down the film — its whole job is to hand off control.
 * A thin vertical line with a slow travelling highlight reads as "there is more
 * below" without a literal bouncing arrow.
 *
 * rAF-driven from the damped playhead + intro flag; writes to a ref, off the
 * React render path. Hidden entirely under reduced motion (the calm variant
 * keeps native scrollbars as the affordance).
 */
export function ScrollCue() {
  const ref = useRef<HTMLDivElement | null>(null);
  const introComplete = useAppStore((s) => s.introComplete);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const el = ref.current;
      if (el) {
        const { reducedMotion } = useAppStore.getState();
        if (reducedMotion || !introComplete) {
          el.style.opacity = '0';
        } else {
          const progress = useScrollStore.getState().progress;
          // Appear across the tail of the reveal (0.7→0.85), fade as we depart (0.9→1).
          const presence = presenceWindow(progress, 0.7, 0.85, 0.9, 1);
          el.style.opacity = presence.toFixed(3);
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [introComplete]);

  return (
    <div
      ref={ref}
      aria-hidden
      style={{
        position: 'fixed',
        bottom: '2.2rem',
        right: '2.2rem',
        zIndex: 20,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.7rem',
        opacity: 0,
        transition: 'opacity 500ms ease',
      }}
    >
      <span
        style={{
          writingMode: 'vertical-rl',
          fontFamily: 'var(--font-sans)',
          fontSize: '0.6rem',
          letterSpacing: '0.36em',
          textTransform: 'uppercase',
          color: 'var(--color-ink-muted)',
        }}
      >
        {copy.hero.scrollCue}
      </span>
      <span
        aria-hidden
        style={{
          position: 'relative',
          display: 'block',
          width: '1px',
          height: '48px',
          background: 'rgba(138,141,146,0.35)',
          overflow: 'hidden',
        }}
      >
        <span
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '40%',
            background: 'linear-gradient(180deg, rgba(201,162,75,0), var(--color-gold))',
            animation: 'atlas-scroll-cue 2.2s cubic-bezier(0.76, 0, 0.24, 1) infinite',
          }}
        />
      </span>
    </div>
  );
}
