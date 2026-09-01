'use client';

import { useEffect, useRef } from 'react';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { useInputStore } from '@/stores/input-store';
import { focusPullIn, typographyParallax, TYPO_DEPTH_HEADLINE, TYPO_DEPTH_SUB } from '@/lib/reveal';
import { copy } from '@/content/copy';

/**
 * HeroType (hero storyboard — Scene 6 "large cinematic typography fades in"; §5
 * typography — "resolves by coming into focus, never flies in").
 *
 * The display headline and its quiet sub-line, resolved by a focus-pull as the
 * playhead crosses the back half of the reveal: blur clears, tracking tightens,
 * opacity rises, a hair of scale settles. The sub-line trails the headline
 * slightly so the eye lands on the statement first. Under reduced motion the
 * pull-in collapses to a plain scroll-tied fade (see focusPullIn).
 *
 * Driven by an rAF loop that reads the damped playhead and writes styles to refs
 * directly — never React state per frame. It occupies the full hero frame but is
 * pointer-transparent so it never intercepts the CTA or scroll.
 */
export function HeroType() {
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const subRef = useRef<HTMLParagraphElement | null>(null);
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const progress = useScrollStore.getState().progress;
      // Shared look vector (mouse+gyro) → shallow in-world parallax, so the type
      // lives in the room's depth rather than flat on glass. Zero under reduced motion.
      const look = useInputStore.getState().look;

      const headline = headlineRef.current;
      if (headline) {
        // Headline resolves across Scene 5→6 (0.55 → 0.82).
        const r = focusPullIn(progress, 0.55, 0.82, {
          maxBlur: 16,
          maxTracking: 0.26,
          fromScale: 1.05,
          reducedMotion,
        });
        const p = typographyParallax(look, TYPO_DEPTH_HEADLINE, { reducedMotion });
        headline.style.opacity = r.opacity.toFixed(3);
        headline.style.filter = r.blurPx > 0.01 ? `blur(${r.blurPx.toFixed(2)}px)` : 'none';
        headline.style.letterSpacing = `${r.letterSpacingEm.toFixed(4)}em`;
        // Parallax offset (fixed px, applied first) composed with the focus-pull scale.
        headline.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) scale(${r.scale.toFixed(4)})`;
      }

      const sub = subRef.current;
      if (sub) {
        // Sub-line trails the headline (0.66 → 0.9).
        const r = focusPullIn(progress, 0.66, 0.9, {
          maxBlur: 9,
          maxTracking: 0.14,
          fromScale: 1.02,
          reducedMotion,
        });
        // Shallower depth than the headline → the two lines separate in space.
        const p = typographyParallax(look, TYPO_DEPTH_SUB, { reducedMotion });
        sub.style.opacity = r.opacity.toFixed(3);
        sub.style.filter = r.blurPx > 0.01 ? `blur(${r.blurPx.toFixed(2)}px)` : 'none';
        sub.style.letterSpacing = `${(0.08 + r.letterSpacingEm).toFixed(4)}em`;
        sub.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) scale(${r.scale.toFixed(4)})`;
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 15,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: 'clamp(6rem, 18vh, 12rem)',
        paddingInline: '1.5rem',
        pointerEvents: 'none',
        textAlign: 'center',
      }}
    >
      <h1
        ref={headlineRef}
        style={{
          margin: 0,
          opacity: 0,
          fontFamily: 'var(--font-display)',
          fontWeight: 400,
          lineHeight: 1.02,
          fontSize: 'clamp(2.4rem, 7vw, 6rem)',
          color: 'var(--color-ink)',
          textShadow: '0 2px 40px rgba(0,0,0,0.55)',
          maxWidth: '16ch',
          willChange: 'opacity, filter, transform, letter-spacing',
        }}
      >
        {copy.hero.headline}
      </h1>
      <p
        ref={subRef}
        style={{
          margin: '1.4rem 0 0',
          opacity: 0,
          fontFamily: 'var(--font-sans)',
          fontSize: 'clamp(0.8rem, 1.5vw, 1.05rem)',
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: 'var(--color-ink-silver)',
          willChange: 'opacity, filter, transform, letter-spacing',
        }}
      >
        {copy.hero.subhead}
      </p>
    </div>
  );
}
