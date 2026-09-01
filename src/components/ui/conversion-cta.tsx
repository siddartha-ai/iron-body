'use client';

import { useEffect, useRef, useState } from 'react';
import { useScrollStore } from '@/stores/scroll-store';
import { useAppStore } from '@/stores/app-store';
import { useMagnetic } from '@/interaction/use-magnetic';
import { copy } from '@/content/copy';

/**
 * ConversionCTA (roadmap — "conversion in PARALLEL, not bolted on at the end";
 * awwwards critique fix #1). The M1 conversion PRIMITIVE.
 *
 * A single, quiet, ever-present invitation to begin — the one persistent
 * affordance that makes this a *converting* experience and not just a beautiful
 * film. It is present from the first screen (so intent is always one gesture
 * away) but stays deferential during the reveal: barely-there while the subject
 * emerges, then settling to full presence once he has fully arrived, so it never
 * competes with the goosebump moment.
 *
 * M1 scope is a primitive: a fixed, always-reachable button wired to a no-op
 * placeholder action. The real conversion flow (booking / application) lands in a
 * later milestone; the ARCHITECTURE — persistent, progress-aware, accessible — is
 * here now so conversion is designed in from the start.
 *
 * It reads the damped playhead via an rAF loop writing straight to refs (never
 * React state per frame) to stay off the render path; only the discrete
 * "revealed" latch flips React state.
 */
export function ConversionCTA() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const introComplete = useAppStore((s) => s.introComplete);
  const [revealed, setRevealed] = useState(false);

  // Magnetic pull on the primary CTA (M5 chunk 1). Attached to the <button>, whose
  // own transform is otherwise unused — the outer wrap owns the reveal transform, so
  // the two never fight. Subtle, pointer-only, off under reduced motion/touch.
  const magnetRef = useMagnetic<HTMLButtonElement>();

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const el = wrapRef.current;
      if (el) {
        const progress = useScrollStore.getState().progress;
        // Deferential during the reveal (0→0.6), full presence once arrived.
        const base = introComplete ? 0.55 : 0.0;
        const settled = Math.min(1, Math.max(0, (progress - 0.55) / 0.25));
        const opacity = Math.min(1, base + settled * (1 - base));
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translateY(${(1 - opacity) * 8}px)`;
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [introComplete]);

  // Latch a discrete "revealed" state once the intro completes (for pointer-events).
  useEffect(() => {
    if (introComplete) setRevealed(true);
  }, [introComplete]);

  const onBegin = () => {
    // M1 placeholder: the real booking/application flow arrives in a later
    // milestone. Kept as an explicit seam so the conversion architecture exists now.
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('atlas:begin'));
    }
  };

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'fixed',
        bottom: '2rem',
        left: '50%',
        zIndex: 25,
        transform: 'translateY(8px)',
        translate: '-50% 0',
        opacity: 0,
        pointerEvents: revealed ? 'auto' : 'none',
        transition: 'opacity 200ms linear',
      }}
    >
      <button
        type="button"
        ref={magnetRef}
        onClick={onBegin}
        // Keyboard/SR guard (M6 Ch5): the pill is invisible + pointer-inert during
        // the arrival reveal (opacity 0, wrap pointer-events:none), so it must also
        // leave the tab order and the a11y tree until it has actually revealed —
        // otherwise a keyboard user could focus (and the new focus ring would frame)
        // a control that isn't there yet. `revealed` latches once on introComplete
        // and never flips back, so this is a no-op after the arrival. Same idiom as
        // GoalSelector / the express dock; no behavior change once present.
        aria-hidden={!revealed}
        tabIndex={revealed ? 0 : -1}
        style={{
          appearance: 'none',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.7em',
          background: 'linear-gradient(180deg, rgba(201,162,75,0.16), rgba(201,162,75,0.06))',
          border: '1px solid rgba(201,162,75,0.55)',
          color: 'var(--color-ink)',
          padding: '0.85rem 2.1rem',
          borderRadius: '999px',
          fontFamily: 'var(--font-sans)',
          fontSize: '0.8rem',
          letterSpacing: '0.24em',
          textTransform: 'uppercase',
          backdropFilter: 'blur(6px)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
        }}
      >
        {copy.hero.cta}
        <span aria-hidden style={{ color: 'var(--color-gold)' }}>
          →
        </span>
      </button>
    </div>
  );
}
