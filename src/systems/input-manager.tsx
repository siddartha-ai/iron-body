'use client';

import { useEffect } from 'react';
import { useInputStore } from '@/stores/input-store';
import { clamp } from '@/lib/math';

/**
 * InputManager (architecture §9 — input abstraction).
 *
 * Mouse (pointer) and device orientation (gyro) BOTH feed the same normalized
 * `look` vector, so every reactive system stays input-agnostic. This lives in
 * the DOM (not the canvas): it listens to window events and writes `look` +
 * pointer/gyro flags into the input store; the 3D systems read that store.
 *
 * The gyro listener only attaches once `gyroActive` is true — that flag is
 * flipped by the audio/enter ceremony after the iOS DeviceOrientation permission
 * is granted (a single elegant tap). Until then, or on hover-capable devices,
 * pointer drives `look`.
 *
 * Writes are rAF-batched: pointer/orientation events fire faster than frames, so
 * we coalesce to at most one store write per frame to stay off the hot path.
 */
export function InputManager() {
  const setLook = useInputStore((s) => s.setLook);
  const setPointerActive = useInputStore((s) => s.setPointerActive);
  const gyroActive = useInputStore((s) => s.gyroActive);

  // Pointer input.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hoverCapable = typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches;
    setPointerActive(hoverCapable);

    let targetX = 0;
    let targetY = 0;
    let raf = 0;
    let dirty = false;

    const flush = () => {
      raf = 0;
      if (dirty) {
        setLook({ x: targetX, y: targetY });
        dirty = false;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      // Center-origin, -1..1, y up.
      targetX = clamp((e.clientX / w) * 2 - 1, -1, 1);
      targetY = clamp(-((e.clientY / h) * 2 - 1), -1, 1);
      dirty = true;
      if (!raf) raf = requestAnimationFrame(flush);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [setLook, setPointerActive]);

  // Gyro input (mobile) — only while active (post-permission).
  useEffect(() => {
    if (typeof window === 'undefined' || !gyroActive) return;

    let targetX = 0;
    let targetY = 0;
    let raf = 0;
    let dirty = false;

    const flush = () => {
      raf = 0;
      if (dirty) {
        setLook({ x: targetX, y: targetY });
        dirty = false;
      }
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      // gamma: left/right [-90..90]; beta: front/back [-180..180].
      const gamma = e.gamma ?? 0;
      const beta = e.beta ?? 0;
      // Map a comfortable tilt range to -1..1, centered on a natural hold (~45°).
      targetX = clamp(gamma / 35, -1, 1);
      targetY = clamp((beta - 45) / 35, -1, 1);
      dirty = true;
      if (!raf) raf = requestAnimationFrame(flush);
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [gyroActive, setLook]);

  return null;
}
