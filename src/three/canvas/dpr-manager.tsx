'use client';

import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useQualityStore } from '@/stores/quality-store';

/**
 * DprManager (architecture §8 — adaptive DPR).
 *
 * The PerformanceManager writes a target device-pixel-ratio into the quality
 * store (clamped to the active tier's `maxDpr`). This component is the single
 * place that pushes that value into the WebGL renderer, so resolution scaling
 * is centralized and the rest of the app never touches `gl.setPixelRatio`.
 *
 * On mount it also seeds the store's dpr from the real device ratio clamped to
 * the tier ceiling, so the first frame renders at a sane resolution before the
 * performance sampler has warmed up.
 */
export function DprManager() {
  const gl = useThree((s) => s.gl);
  const setDpr = useQualityStore((s) => s.setDpr);
  const dpr = useQualityStore((s) => s.dpr);
  const maxDpr = useQualityStore((s) => s.settings.maxDpr);

  // Seed the store from the device ratio (clamped) once we know the ceiling.
  useEffect(() => {
    const device = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    setDpr(Math.min(device, maxDpr));
  }, [maxDpr, setDpr]);

  // Apply the store's dpr to the renderer whenever it changes.
  useEffect(() => {
    const clamped = Math.min(Math.max(dpr, 0.5), maxDpr);
    gl.setPixelRatio(clamped);
  }, [gl, dpr, maxDpr]);

  return null;
}
