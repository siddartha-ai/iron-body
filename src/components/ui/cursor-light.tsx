'use client';

import { useEffect, useRef } from 'react';
import { useInputStore } from '@/stores/input-store';
import { useAppStore } from '@/stores/app-store';
import { damp } from '@/lib/math';
import { CURSOR_LIGHT_LAMBDA, lookToViewportPx } from '@/interaction/reactivity';

/**
 * CursorLight (interaction philosophy — "the cursor carries light"; §9).
 *
 * A soft, warm radial glow that follows the pointer, as if the visitor holds a
 * small light in the dark room. This is the DOM twin of the in-canvas cursor
 * point-light (LightingSystem) — together they sell the idea that YOUR presence
 * illuminates him. It is deliberately faint (a suggestion, not a spotlight).
 *
 * It NEVER replaces the native cursor (no `cursor: none` anywhere), so it can't
 * hurt pointer usability — it is purely additive light, which is why it survives
 * the awwwards-review's "custom cursors hurt usability" critique. The M5 refinement
 * gives it WEIGHT: instead of snapping 1:1 to the pointer, the glow eases toward the
 * look position with `@/lib/math` `damp`, so the light you carry has mass and trails
 * your hand — matching the in-canvas point-light, which already damps its position.
 *
 * Desktop-only and off under reduced-motion: on touch there is no cursor, and the
 * calm variant removes all pointer-reactive motion. We read the SAME normalized
 * look vector the 3D world uses (not raw mouse), so DOM and canvas stay in lockstep,
 * and we write straight to a ref's transform in an rAF — never through React state —
 * to keep it off the render path.
 */
export function CursorLight() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const el = ref.current;
    if (!el) return;

    // Eased position (viewport px), persisted across frames — the light's "mass".
    let curX = 0;
    let curY = 0;
    let wasVisible = false;
    let raf = 0;
    let last = 0;

    const render = (time: number) => {
      const dt = last ? Math.min((time - last) / 1000, 0.1) : 0;
      last = time;

      const { pointerActive, look } = useInputStore.getState();
      const { reducedMotion } = useAppStore.getState();
      const visible = pointerActive && !reducedMotion;

      if (visible) {
        // look is centered, -1..1; map to viewport coordinates (shared mapping).
        const target = lookToViewportPx(look, window.innerWidth, window.innerHeight);
        if (!wasVisible) {
          // Snap on appear so the glow fades in where the pointer is, not sliding
          // in from the corner; thereafter it trails with weight.
          curX = target.x;
          curY = target.y;
        } else {
          curX = damp(curX, target.x, CURSOR_LIGHT_LAMBDA, dt);
          curY = damp(curY, target.y, CURSOR_LIGHT_LAMBDA, dt);
        }
        el.style.opacity = '1';
        el.style.transform = `translate3d(${curX}px, ${curY}px, 0) translate(-50%, -50%)`;
      } else {
        el.style.opacity = '0';
      }
      wasVisible = visible;
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        width: '46vmax',
        height: '46vmax',
        pointerEvents: 'none',
        zIndex: 5,
        opacity: 0,
        mixBlendMode: 'screen',
        transition: 'opacity 600ms cubic-bezier(0.16, 1, 0.3, 1)',
        background:
          'radial-gradient(closest-side, rgba(201,162,75,0.10), rgba(201,162,75,0.04) 45%, rgba(5,5,5,0) 72%)',
      }}
    />
  );
}
