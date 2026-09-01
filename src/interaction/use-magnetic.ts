'use client';

import { useEffect, useRef } from 'react';
import { useInputStore } from '@/stores/input-store';
import { useAppStore } from '@/stores/app-store';
import { damp } from '@/lib/math';
import { MAGNETIC_LAMBDA, lookToViewportPx, magneticTarget } from '@/interaction/reactivity';

/**
 * useMagnetic (roadmap §M5 chunk 1 — "Magnetic buttons (metal/light response)").
 *
 * Attaches a subtle, sprung "pull toward the pointer" to any element. Returns a
 * ref you spread onto the element you want magnetized (typically the primary CTA).
 *
 * How it honors the chunk's constraints:
 *   • USES THE EXISTING INPUT ABSTRACTION — it reads the shared `look` vector and
 *     derives the pointer position from it (`lookToViewportPx`). It attaches NO
 *     `pointermove` listener of its own, so there is no second input system and no
 *     new hot-path event listener (only a passive `resize` to refresh the rect).
 *   • PHYSICAL, NOT RIGID — the offset eases toward its target with `@/lib/math`
 *     `damp` (the same frame-rate-independent chase the scroll/camera use), so the
 *     button reads as weighted metal leaning toward your hand, never a hard snap.
 *   • CAPPED + USABLE — `magneticTarget` clamps the pull to a few px toward the
 *     cursor, smaller than the button's padding, so the label never slides out from
 *     under the pointer (the pull AIDS acquisition; it can only move to meet you).
 *   • POINTER-ONLY + REDUCED-MOTION SAFE — it rests at {0,0} unless a pointer is
 *     active (hover-capable device) and reduced motion is off; on touch/gyro and in
 *     the calm variant it simply never moves. Keyboard focus/activation are wholly
 *     unaffected (transform does not change hit-testing or focus order).
 *
 * Writes straight to the element's `transform` inside an rAF — never React state —
 * to stay off the render path (same discipline as the cursor-light / CTA reveal).
 */
export function useMagnetic<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const el = ref.current;
    if (!el) return;

    // Current (eased) offset, persisted across frames. No per-frame allocation.
    let curX = 0;
    let curY = 0;

    // Cached button center (viewport px), refreshed lazily — the CTA is fixed, so
    // its center only changes on resize; we avoid a getBoundingClientRect every frame.
    let centerX = 0;
    let centerY = 0;
    let rectStale = true;
    const markStale = () => {
      rectStale = true;
    };

    let raf = 0;
    let last = 0;

    const render = (time: number) => {
      const dt = last ? Math.min((time - last) / 1000, 0.1) : 0;
      last = time;

      const { look, pointerActive } = useInputStore.getState();
      const { reducedMotion } = useAppStore.getState();
      const active = pointerActive && !reducedMotion;

      let targetX = 0;
      let targetY = 0;

      if (active) {
        if (rectStale) {
          const r = el.getBoundingClientRect();
          // Use the rect's own translation-free center: subtract the transform we
          // applied last frame so the anchor is the button's LAYOUT position, not
          // its pulled position (otherwise the pull would chase its own tail).
          centerX = r.left + r.width / 2 - curX;
          centerY = r.top + r.height / 2 - curY;
          rectStale = false;
        }
        const pointer = lookToViewportPx(look, window.innerWidth, window.innerHeight);
        const t = magneticTarget(pointer, { x: centerX, y: centerY });
        targetX = t.x;
        targetY = t.y;
        // The layout center can drift (reveal settle); refresh at a low rate.
        if ((time | 0) % 200 < 17) rectStale = true;
      }

      curX = damp(curX, targetX, MAGNETIC_LAMBDA, dt);
      curY = damp(curY, targetY, MAGNETIC_LAMBDA, dt);

      // Snap tiny residuals to exactly home so we settle cleanly.
      if (!active && Math.abs(curX) < 0.01 && Math.abs(curY) < 0.01) {
        curX = 0;
        curY = 0;
      }

      el.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;
      raf = requestAnimationFrame(render);
    };

    window.addEventListener('resize', markStale, { passive: true });
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', markStale);
      el.style.transform = '';
    };
  }, []);

  return ref;
}
